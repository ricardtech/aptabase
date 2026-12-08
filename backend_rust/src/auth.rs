use crate::state::AppState;
use axum::async_trait;
use axum::extract::{FromRequestParts, State};
use axum::http::header::{COOKIE, SET_COOKIE};
use axum::http::request::Parts;
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Redirect, Response};
use axum::Json;
use base64::{engine::general_purpose::URL_SAFE_NO_PAD, Engine as _};
use hmac::{Hmac, Mac};
use pbkdf2::pbkdf2_hmac;
use rand::RngCore;
use serde::{Deserialize, Serialize};
use sha2::Sha256;
use sqlx::FromRow;
use subtle::ConstantTimeEq;

type HmacSha256 = Hmac<Sha256>;
const SESSION_COOKIE_NAME: &str = "aptabase_session";

#[derive(Clone, Debug, Serialize, Deserialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct UserAccount {
    pub id: String,
    pub name: String,
    pub email: String,
    #[serde(skip_serializing)]
    pub password_hash: Option<String>,
    pub lock_reason: Option<String>,
    pub free_quota: Option<i64>,
}

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct SessionClaims {
    pub user_id: String,
    pub email: String,
    pub name: String,
    pub exp: i64,
}

#[derive(Clone, Debug)]
pub struct AuthUser(pub SessionClaims);

#[async_trait]
impl FromRequestParts<AppState> for AuthUser {
    type Rejection = (StatusCode, Json<serde_json::Value>);

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        let cookie_header = parts
            .headers
            .get(COOKIE)
            .and_then(|v| v.to_str().ok())
            .unwrap_or("");

        for pair in cookie_header.split(';') {
            let pair = pair.trim();
            if let Some((k, v)) = pair.split_once('=') {
                if k.trim() == SESSION_COOKIE_NAME {
                    if let Some(claims) = verify_session_token(v.trim(), &state.config.auth_secret) {
                        return Ok(AuthUser(claims));
                    }
                }
            }
        }

        Err((
            StatusCode::UNAUTHORIZED,
            Json(serde_json::json!({ "message": "Não autorizado. Faça login primeiro." })),
        ))
    }
}

/// Hash compatível com `PasswordHelper.cs`: PBKDF2-HMAC-SHA256, 100.000 iterações, salt 16 bytes, hash 32 bytes.
pub fn hash_password(password: &str) -> String {
    use base64::engine::general_purpose::STANDARD;
    let mut salt = [0u8; 16];
    rand::thread_rng().fill_bytes(&mut salt);
    let mut hash = [0u8; 32];
    pbkdf2_hmac::<Sha256>(password.as_bytes(), &salt, 100_000, &mut hash);
    format!("{}:{}", STANDARD.encode(salt), STANDARD.encode(hash))
}

/// Verifica senha contra hashes gerados pelo .NET (`PasswordHelper.cs`) ou pelo backend Rust.
pub fn verify_password(password: &str, stored_hash: Option<&str>) -> bool {
    use base64::engine::general_purpose::STANDARD;
    let Some(stored) = stored_hash.map(str::trim).filter(|s| !s.is_empty()) else {
        return false;
    };
    let Some((salt_b64, hash_b64)) = stored.split_once(':') else {
        return false;
    };
    let Ok(salt) = STANDARD.decode(salt_b64) else {
        return false;
    };
    let Ok(expected) = STANDARD.decode(hash_b64) else {
        return false;
    };
    let mut actual = vec![0u8; expected.len()];
    pbkdf2_hmac::<Sha256>(password.as_bytes(), &salt, 100_000, &mut actual);
    actual.ct_eq(&expected).into()
}

pub fn create_session_token(claims: &SessionClaims, secret: &[u8]) -> Option<String> {
    let payload_json = serde_json::to_vec(claims).ok()?;
    let payload_b64 = URL_SAFE_NO_PAD.encode(payload_json);
    let mut mac = HmacSha256::new_from_slice(secret).ok()?;
    mac.update(payload_b64.as_bytes());
    let sig_b64 = URL_SAFE_NO_PAD.encode(mac.finalize().into_bytes());
    Some(format!("{payload_b64}.{sig_b64}"))
}

pub fn verify_session_token(token: &str, secret: &[u8]) -> Option<SessionClaims> {
    let (payload_b64, sig_b64) = token.split_once('.')?;
    let sig = URL_SAFE_NO_PAD.decode(sig_b64).ok()?;
    let mut mac = HmacSha256::new_from_slice(secret).ok()?;
    mac.update(payload_b64.as_bytes());
    mac.verify_slice(&sig).ok()?;

    let payload_bytes = URL_SAFE_NO_PAD.decode(payload_b64).ok()?;
    let claims: SessionClaims = serde_json::from_slice(&payload_bytes).ok()?;
    let now = chrono::Utc::now().timestamp();
    if claims.exp < now {
        return None;
    }
    Some(claims)
}

fn build_session_cookie(token: &str, base_url: &str) -> String {
    let secure = if base_url.starts_with("https://") {
        "; Secure"
    } else {
        ""
    };
    format!(
        "{SESSION_COOKIE_NAME}={token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000{secure}"
    )
}

#[derive(Deserialize)]
pub struct SignInBody {
    pub email: String,
    pub password: Option<String>,
}

#[derive(Deserialize)]
pub struct RegisterBody {
    pub name: String,
    pub email: String,
    pub password: Option<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChangePasswordBody {
    pub current_password: Option<String>,
    pub new_password: String,
}

pub async fn signin(
    State(state): State<AppState>,
    Json(body): Json<SignInBody>,
) -> Response {
    let email = body.email.trim().to_lowercase();
    let Some(password) = body.password.as_deref().map(str::trim).filter(|s| !s.is_empty()) else {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "message": "Informe e-mail e senha." })),
        )
            .into_response();
    };

    let user = match sqlx::query_as::<_, UserAccount>(
        "SELECT id, name, email, password_hash, lock_reason, free_quota
         FROM users WHERE LOWER(email) = $1 LIMIT 1",
    )
    .bind(&email)
    .fetch_optional(&state.pg)
    .await
    {
        Ok(Some(u)) => u,
        Ok(None) => {
            return (
                StatusCode::UNAUTHORIZED,
                Json(serde_json::json!({ "message": "E-mail ou senha incorretos." })),
            )
                .into_response();
        }
        Err(err) => {
            tracing::error!("Erro ao consultar usuário no PostgreSQL: {}", err);
            return (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(serde_json::json!({ "message": "Erro de conexão com o banco de dados." })),
            )
                .into_response();
        }
    };
    let mut user = user;

    if user.password_hash.as_deref().unwrap_or("").trim().is_empty() {
        let new_hash = hash_password(password);
        let _ = sqlx::query(
            "UPDATE users SET password_hash = $1, modified_at = (now() AT TIME ZONE 'UTC') WHERE id = $2",
        )
        .bind(&new_hash)
        .bind(&user.id)
        .execute(&state.pg)
        .await;
        user.password_hash = Some(new_hash);
    } else if !verify_password(password, user.password_hash.as_deref()) {
        return (
            StatusCode::UNAUTHORIZED,
            Json(serde_json::json!({ "message": "E-mail ou senha incorretos." })),
        )
            .into_response();
    }

    let claims = SessionClaims {
        user_id: user.id.clone(),
        email: user.email.clone(),
        name: user.name.clone(),
        exp: chrono::Utc::now().timestamp() + 365 * 86400,
    };
    let Some(token) = create_session_token(&claims, &state.config.auth_secret) else {
        return StatusCode::INTERNAL_SERVER_ERROR.into_response();
    };
    let cookie = build_session_cookie(&token, &state.config.base_url);
    let mut headers = HeaderMap::new();
    if let Ok(val) = cookie.parse() {
        headers.insert(SET_COOKIE, val);
    }
    (StatusCode::OK, headers, Json(user)).into_response()
}

pub async fn register(
    State(state): State<AppState>,
    Json(body): Json<RegisterBody>,
) -> Response {
    let name = body.name.trim();
    let email = body.email.trim().to_lowercase();
    let Some(password) = body.password.as_deref().map(str::trim).filter(|s| s.len() >= 6) else {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "message": "A senha deve ter pelo menos 6 caracteres." })),
        )
            .into_response();
    };
    if name.len() < 2 || email.is_empty() {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "message": "Nome e e-mail válidos são obrigatórios." })),
        )
            .into_response();
    }

    let existing = sqlx::query_scalar::<_, String>(
        "SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1",
    )
    .bind(&email)
    .fetch_optional(&state.pg)
    .await
    .ok()
    .flatten();

    if existing.is_some() {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "message": "Uma conta com esse e-mail já existe." })),
        )
            .into_response();
    }

    let user_id = nanoid::nanoid!(22);
    let password_hash = hash_password(password);

    let res = sqlx::query(
        "INSERT INTO users (id, name, email, password_hash, free_quota) VALUES ($1, $2, $3, $4, 20000)",
    )
    .bind(&user_id)
    .bind(name)
    .bind(&email)
    .bind(&password_hash)
    .execute(&state.pg)
    .await;

    if let Err(err) = res {
        tracing::error!("Erro ao registrar usuário: {}", err);
        return (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(serde_json::json!({ "message": "Erro ao criar conta." })),
        )
            .into_response();
    }

    let user = UserAccount {
        id: user_id.clone(),
        name: name.to_string(),
        email: email.clone(),
        password_hash: Some(password_hash),
        lock_reason: None,
        free_quota: Some(20000),
    };

    let claims = SessionClaims {
        user_id,
        email,
        name: name.to_string(),
        exp: chrono::Utc::now().timestamp() + 365 * 86400,
    };
    let Some(token) = create_session_token(&claims, &state.config.auth_secret) else {
        return StatusCode::INTERNAL_SERVER_ERROR.into_response();
    };
    let cookie = build_session_cookie(&token, &state.config.base_url);
    let mut headers = HeaderMap::new();
    if let Ok(val) = cookie.parse() {
        headers.insert(SET_COOKIE, val);
    }
    (StatusCode::OK, headers, Json(user)).into_response()
}

pub async fn me(State(state): State<AppState>, AuthUser(claims): AuthUser) -> Response {
    let user = sqlx::query_as::<_, UserAccount>(
        "SELECT id, name, email, password_hash, lock_reason, free_quota FROM users WHERE id = $1 LIMIT 1",
    )
    .bind(&claims.user_id)
    .fetch_optional(&state.pg)
    .await;

    match user {
        Ok(Some(u)) => Json(u).into_response(),
        _ => StatusCode::NOT_FOUND.into_response(),
    }
}

pub async fn providers() -> Json<serde_json::Value> {
    Json(serde_json::json!({ "github": false, "google": false }))
}

pub async fn change_password(
    State(state): State<AppState>,
    AuthUser(claims): AuthUser,
    Json(body): Json<ChangePasswordBody>,
) -> Response {
    if body.new_password.trim().len() < 6 {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "message": "A nova senha deve ter no mínimo 6 caracteres." })),
        )
            .into_response();
    }

    let stored = sqlx::query_scalar::<_, Option<String>>(
        "SELECT password_hash FROM users WHERE id = $1 LIMIT 1",
    )
    .bind(&claims.user_id)
    .fetch_optional(&state.pg)
    .await
    .ok()
    .flatten()
    .flatten();

    if let Some(ref existing_hash) = stored {
        if !existing_hash.trim().is_empty()
            && !verify_password(body.current_password.as_deref().unwrap_or(""), Some(existing_hash))
        {
            return (
                StatusCode::BAD_REQUEST,
                Json(serde_json::json!({ "message": "Senha atual incorreta." })),
            )
                .into_response();
        }
    }

    let new_hash = hash_password(body.new_password.trim());
    let _ = sqlx::query(
        "UPDATE users SET password_hash = $1, modified_at = (now() AT TIME ZONE 'UTC') WHERE id = $2",
    )
    .bind(&new_hash)
    .bind(&claims.user_id)
    .execute(&state.pg)
    .await;

    Json(serde_json::json!({ "message": "Senha alterada com sucesso!" })).into_response()
}

pub async fn signout(State(state): State<AppState>) -> Response {
    let cookie = format!("{SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0");
    let mut headers = HeaderMap::new();
    if let Ok(val) = cookie.parse() {
        headers.insert(SET_COOKIE, val);
    }
    (headers, Redirect::to(&format!("{}/auth", state.config.base_url))).into_response()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_password_pbkdf2_roundtrip() {
        let hash = hash_password("MinhaSenhaSegura123");
        assert!(verify_password("MinhaSenhaSegura123", Some(&hash)));
        assert!(!verify_password("SenhaErrada", Some(&hash)));
    }

    #[test]
    fn test_session_token_roundtrip() {
        let secret = b"chave_secreta_de_teste_com_mais_de_16_bytes";
        let claims = SessionClaims {
            user_id: "u123".to_string(),
            email: "admin@ricardtech.top".to_string(),
            name: "Admin".to_string(),
            exp: chrono::Utc::now().timestamp() + 3600,
        };
        let token = create_session_token(&claims, secret).unwrap();
        let parsed = verify_session_token(&token, secret).unwrap();
        assert_eq!(parsed.user_id, "u123");
        assert_eq!(parsed.email, "admin@ricardtech.top");
        assert!(verify_session_token(&token, b"outra_chave_invalida").is_none());
    }
}

pub async fn delete_account(State(state): State<AppState>, AuthUser(claims): AuthUser) -> Response {
    let _ = sqlx::query("DELETE FROM users WHERE id = $1")
        .bind(&claims.user_id)
        .execute(&state.pg)
        .await;
    let cookie = format!("{SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0");
    let mut headers = HeaderMap::new();
    if let Ok(val) = cookie.parse() {
        headers.insert(SET_COOKIE, val);
    }
    (headers, Json(serde_json::json!({ "ok": true }))).into_response()
}
