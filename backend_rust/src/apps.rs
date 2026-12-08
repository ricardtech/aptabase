use crate::auth::AuthUser;
use crate::state::AppState;
use axum::extract::{Path, State};
use axum::http::header::CONTENT_TYPE;
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::Json;
use base64::{engine::general_purpose::STANDARD as B64, Engine as _};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct ApplicationDto {
    pub id: String,
    pub name: String,
    pub icon_path: Option<String>,
    pub app_key: String,
    pub category: Option<String>,
    pub has_ownership: bool,
    pub has_events: bool,
    pub lock_reason: Option<String>,
}

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct AppShareDto {
    pub email: String,
    pub created_at: chrono::DateTime<chrono::Utc>,
}

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct AppRequestDto {
    pub target_user_email: String,
    pub requested_at: chrono::NaiveDateTime,
    pub status: String,
    pub purpose: String,
}

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct IncomingAppRequestDto {
    pub app_id: String,
    pub app_name: String,
    pub requester_email: String,
    pub requested_at: chrono::NaiveDateTime,
    pub purpose: String,
}

#[derive(Deserialize)]
pub struct CreateAppBody {
    pub name: String,
    pub category: Option<String>,
}

#[derive(Deserialize)]
pub struct UpdateAppBody {
    pub name: String,
    #[serde(default)]
    pub icon: String,
    pub category: Option<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InitiateAppRequestBody {
    pub target_user_email: String,
    pub purpose: String,
}

pub async fn list_apps(State(state): State<AppState>, AuthUser(user): AuthUser) -> Response {
    let rows = sqlx::query_as::<_, ApplicationDto>(
        "SELECT a.id, a.name, a.icon_path, a.app_key, a.category,
                (a.owner_id = $1) AS has_ownership,
                a.has_events, u.lock_reason
         FROM apps a
         LEFT JOIN app_shares s ON s.app_id = a.id
         INNER JOIN users u ON u.id = a.owner_id
         WHERE (a.owner_id = $1 OR LOWER(s.email) = LOWER($2))
           AND a.deleted_at IS NULL
         GROUP BY a.id, a.name, a.icon_path, a.app_key, a.category, a.owner_id, a.has_events, u.lock_reason
         ORDER BY a.name",
    )
    .bind(&user.user_id)
    .bind(&user.email)
    .fetch_all(&state.pg)
    .await;

    match rows {
        Ok(apps) => Json(apps).into_response(),
        Err(err) => {
            tracing::error!("Erro ao listar apps: {}", err);
            StatusCode::INTERNAL_SERVER_ERROR.into_response()
        }
    }
}

pub async fn create_app(
    State(state): State<AppState>,
    AuthUser(user): AuthUser,
    Json(body): Json<CreateAppBody>,
) -> Response {
    let name = body.name.trim();
    if name.len() < 2 || name.len() > 40 {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "message": "O nome do aplicativo deve ter entre 2 e 40 caracteres." })),
        )
            .into_response();
    }

    let id = nanoid::nanoid!(22);
    let numbers: String = nanoid::nanoid!(10, &['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']);
    let app_key = format!("A-{}-{}", state.config.region, numbers);
    let category = body.category.as_deref().map(str::trim).filter(|s| !s.is_empty()).map(str::to_string);

    let res = sqlx::query(
        "INSERT INTO apps (id, owner_id, name, app_key, category, has_events) VALUES ($1, $2, $3, $4, $5, false)",
    )
    .bind(&id)
    .bind(&user.user_id)
    .bind(name)
    .bind(&app_key)
    .bind(&category)
    .execute(&state.pg)
    .await;

    match res {
        Ok(_) => Json(ApplicationDto {
            id,
            name: name.to_string(),
            icon_path: None,
            app_key,
            category,
            has_ownership: true,
            has_events: false,
            lock_reason: None,
        })
        .into_response(),
        Err(err) => {
            tracing::error!("Erro ao criar app: {}", err);
            StatusCode::INTERNAL_SERVER_ERROR.into_response()
        }
    }
}

pub async fn get_app_by_id(
    State(state): State<AppState>,
    AuthUser(user): AuthUser,
    Path(app_id): Path<String>,
) -> Response {
    let row = sqlx::query_as::<_, ApplicationDto>(
        "SELECT a.id, a.name, a.icon_path, a.app_key, a.category,
                (a.owner_id = $2) AS has_ownership,
                a.has_events, u.lock_reason
         FROM apps a
         LEFT JOIN app_shares s ON s.app_id = a.id
         INNER JOIN users u ON u.id = a.owner_id
         WHERE a.id = $1
           AND (a.owner_id = $2 OR LOWER(s.email) = LOWER($3))
           AND a.deleted_at IS NULL
         GROUP BY a.id, a.name, a.icon_path, a.app_key, a.category, a.owner_id, a.has_events, u.lock_reason",
    )
    .bind(&app_id)
    .bind(&user.user_id)
    .bind(&user.email)
    .fetch_optional(&state.pg)
    .await;

    match row {
        Ok(Some(app)) => Json(app).into_response(),
        Ok(None) => StatusCode::NOT_FOUND.into_response(),
        Err(err) => {
            tracing::error!("Erro ao buscar app {}: {}", app_id, err);
            StatusCode::INTERNAL_SERVER_ERROR.into_response()
        }
    }
}

pub async fn update_app(
    State(state): State<AppState>,
    AuthUser(user): AuthUser,
    Path(app_id): Path<String>,
    Json(body): Json<UpdateAppBody>,
) -> Response {
    let name = body.name.trim();
    if name.len() < 2 || name.len() > 40 {
        return (
            StatusCode::BAD_REQUEST,
            Json(serde_json::json!({ "message": "Nome inválido." })),
        )
            .into_response();
    }

    let existing = sqlx::query_as::<_, ApplicationDto>(
        "SELECT id, name, icon_path, app_key, category, true AS has_ownership, has_events, NULL::text AS lock_reason
         FROM apps WHERE id = $1 AND owner_id = $2 AND deleted_at IS NULL LIMIT 1",
    )
    .bind(&app_id)
    .bind(&user.user_id)
    .fetch_optional(&state.pg)
    .await
    .ok()
    .flatten();

    let Some(mut app) = existing else {
        return StatusCode::NOT_FOUND.into_response();
    };

    if !body.icon.trim().is_empty() {
        let raw_b64 = body
            .icon
            .trim()
            .split_once(',')
            .map(|(_, b)| b)
            .unwrap_or(body.icon.trim());
        if let Ok(bytes) = B64.decode(raw_b64) {
            let blob_path = format!("icons/{}.png", nanoid::nanoid!(16));
            let _ = sqlx::query(
                "INSERT INTO blobs (path, content, content_type) VALUES ($1, $2, 'image/png')
                 ON CONFLICT (path) DO UPDATE SET content = EXCLUDED.content",
            )
            .bind(&blob_path)
            .bind(&bytes)
            .execute(&state.pg)
            .await;
            app.icon_path = Some(blob_path);
        }
    }

    if body.category.is_some() {
        app.category = body.category.as_deref().map(str::trim).filter(|s| !s.is_empty()).map(str::to_string);
    }

    let _ = sqlx::query("UPDATE apps SET name = $1, icon_path = $2, category = $3, modified_at = (now() AT TIME ZONE 'UTC') WHERE id = $4")
        .bind(name)
        .bind(&app.icon_path)
        .bind(&app.category)
        .bind(&app_id)
        .execute(&state.pg)
        .await;

    app.name = name.to_string();
    Json(app).into_response()
}

pub async fn delete_app(
    State(state): State<AppState>,
    AuthUser(user): AuthUser,
    Path(app_id): Path<String>,
) -> Response {
    let res = sqlx::query("UPDATE apps SET deleted_at = now() WHERE id = $1 AND owner_id = $2 AND deleted_at IS NULL")
        .bind(&app_id)
        .bind(&user.user_id)
        .execute(&state.pg)
        .await;

    match res {
        Ok(r) if r.rows_affected() > 0 => Json(serde_json::json!({ "ok": true })).into_response(),
        Ok(_) => StatusCode::NOT_FOUND.into_response(),
        Err(_) => StatusCode::INTERNAL_SERVER_ERROR.into_response(),
    }
}

pub async fn list_shares(
    State(state): State<AppState>,
    AuthUser(user): AuthUser,
    Path(app_id): Path<String>,
) -> Response {
    if !is_owner(&state, &app_id, &user.user_id).await {
        return StatusCode::NOT_FOUND.into_response();
    }
    let rows = sqlx::query_as::<_, AppShareDto>(
        "SELECT email, created_at FROM app_shares WHERE app_id = $1 ORDER BY created_at DESC",
    )
    .bind(&app_id)
    .fetch_all(&state.pg)
    .await
    .unwrap_or_default();
    Json(rows).into_response()
}

pub async fn get_shares_info(
    State(state): State<AppState>,
    AuthUser(user): AuthUser,
    Path(app_id): Path<String>,
) -> Response {
    if !state.user_has_app_access(&user.user_id, &user.email, &app_id).await {
        return StatusCode::NOT_FOUND.into_response();
    }
    let owner = sqlx::query_as::<_, (String, String)>(
        "SELECT u.name, u.email FROM apps a INNER JOIN users u ON u.id = a.owner_id WHERE a.id = $1 LIMIT 1",
    )
    .bind(&app_id)
    .fetch_optional(&state.pg)
    .await
    .ok()
    .flatten();

    let shares = sqlx::query_as::<_, AppShareDto>(
        "SELECT email, created_at FROM app_shares WHERE app_id = $1 ORDER BY created_at DESC",
    )
    .bind(&app_id)
    .fetch_all(&state.pg)
    .await
    .unwrap_or_default();

    Json(serde_json::json!({
        "ownerName": owner.as_ref().map(|o| o.0.as_str()).unwrap_or(""),
        "ownerEmail": owner.as_ref().map(|o| o.1.as_str()).unwrap_or(""),
        "shares": shares,
    }))
    .into_response()
}

pub async fn add_share(
    State(state): State<AppState>,
    AuthUser(user): AuthUser,
    Path((app_id, email)): Path<(String, String)>,
) -> Response {
    if !is_owner(&state, &app_id, &user.user_id).await {
        return StatusCode::NOT_FOUND.into_response();
    }
    let email = email.trim().to_lowercase();
    let _ = sqlx::query(
        "INSERT INTO app_shares (app_id, email) VALUES ($1, $2) ON CONFLICT DO NOTHING",
    )
    .bind(&app_id)
    .bind(&email)
    .execute(&state.pg)
    .await;
    Json(serde_json::json!({ "email": email })).into_response()
}

pub async fn remove_share(
    State(state): State<AppState>,
    AuthUser(user): AuthUser,
    Path((app_id, email)): Path<(String, String)>,
) -> Response {
    if !is_owner(&state, &app_id, &user.user_id).await {
        return StatusCode::NOT_FOUND.into_response();
    }
    let _ = sqlx::query("DELETE FROM app_shares WHERE app_id = $1 AND LOWER(email) = LOWER($2)")
        .bind(&app_id)
        .bind(&email)
        .execute(&state.pg)
        .await;
    StatusCode::OK.into_response()
}

pub async fn list_app_requests(
    State(state): State<AppState>,
    AuthUser(user): AuthUser,
    Path(app_id): Path<String>,
) -> Response {
    if !is_owner(&state, &app_id, &user.user_id).await {
        return StatusCode::NOT_FOUND.into_response();
    }
    let rows = sqlx::query_as::<_, AppRequestDto>(
        "SELECT target_user_email, requested_at, status, purpose
         FROM app_requests WHERE app_id = $1 ORDER BY requested_at DESC",
    )
    .bind(&app_id)
    .fetch_all(&state.pg)
    .await
    .unwrap_or_default();
    Json(rows).into_response()
}

pub async fn create_app_request(
    State(state): State<AppState>,
    AuthUser(user): AuthUser,
    Path(app_id): Path<String>,
    Json(body): Json<InitiateAppRequestBody>,
) -> Response {
    if !is_owner(&state, &app_id, &user.user_id).await {
        return StatusCode::NOT_FOUND.into_response();
    }
    let req_id = nanoid::nanoid!(22);
    let _ = sqlx::query(
        "INSERT INTO app_requests (id, app_id, requester_id, target_user_email, purpose, requested_at, status)
         VALUES ($1, $2, $3, $4, $5, (now() AT TIME ZONE 'UTC'), 'pending')",
    )
    .bind(&req_id)
    .bind(&app_id)
    .bind(&user.user_id)
    .bind(body.target_user_email.trim().to_lowercase())
    .bind(&body.purpose)
    .execute(&state.pg)
    .await;
    Json(serde_json::json!({ "id": req_id })).into_response()
}

pub async fn delete_app_requests(
    State(state): State<AppState>,
    AuthUser(user): AuthUser,
    Path(app_id): Path<String>,
) -> Response {
    if !is_owner(&state, &app_id, &user.user_id).await {
        return StatusCode::NOT_FOUND.into_response();
    }
    let _ = sqlx::query("DELETE FROM app_requests WHERE app_id = $1 AND status = 'pending'")
        .bind(&app_id)
        .execute(&state.pg)
        .await;
    StatusCode::OK.into_response()
}

pub async fn list_incoming_requests(
    State(state): State<AppState>,
    AuthUser(user): AuthUser,
) -> Response {
    let rows = sqlx::query_as::<_, IncomingAppRequestDto>(
        "SELECT r.app_id, a.name AS app_name, u.email AS requester_email, r.requested_at, r.purpose
         FROM app_requests r
         INNER JOIN apps a ON a.id = r.app_id
         INNER JOIN users u ON u.id = r.requester_id
         WHERE LOWER(r.target_user_email) = LOWER($1) AND r.status = 'pending'
         ORDER BY r.requested_at DESC",
    )
    .bind(&user.email)
    .fetch_all(&state.pg)
    .await
    .unwrap_or_default();
    Json(rows).into_response()
}

pub async fn accept_app_request(
    State(state): State<AppState>,
    AuthUser(user): AuthUser,
    Path(app_id): Path<String>,
) -> Response {
    let req = sqlx::query_as::<_, (String, String)>(
        "SELECT id, purpose FROM app_requests
         WHERE app_id = $1 AND LOWER(target_user_email) = LOWER($2) AND status = 'pending'
         LIMIT 1",
    )
    .bind(&app_id)
    .bind(&user.email)
    .fetch_optional(&state.pg)
    .await
    .ok()
    .flatten();

    let Some((req_id, purpose)) = req else {
        return StatusCode::NOT_FOUND.into_response();
    };

    if purpose == "AppOwnership" {
        let _ = sqlx::query("UPDATE apps SET owner_id = $1 WHERE id = $2")
            .bind(&user.user_id)
            .bind(&app_id)
            .execute(&state.pg)
            .await;
    } else {
        let _ = sqlx::query(
            "INSERT INTO app_shares (app_id, email) VALUES ($1, $2) ON CONFLICT DO NOTHING",
        )
        .bind(&app_id)
        .bind(&user.email.to_lowercase())
        .execute(&state.pg)
        .await;
    }

    let _ = sqlx::query(
        "UPDATE app_requests SET status = 'accepted', completed_at = (now() AT TIME ZONE 'UTC') WHERE id = $1",
    )
    .bind(&req_id)
    .execute(&state.pg)
    .await;

    StatusCode::OK.into_response()
}

pub async fn reject_app_request(
    State(state): State<AppState>,
    AuthUser(user): AuthUser,
    Path(app_id): Path<String>,
) -> Response {
    let _ = sqlx::query(
        "UPDATE app_requests SET status = 'rejected', completed_at = (now() AT TIME ZONE 'UTC')
         WHERE app_id = $1 AND LOWER(target_user_email) = LOWER($2) AND status = 'pending'",
    )
    .bind(&app_id)
    .bind(&user.email)
    .execute(&state.pg)
    .await;
    StatusCode::OK.into_response()
}

pub async fn get_upload_blob(
    State(state): State<AppState>,
    Path(path): Path<String>,
) -> Response {
    let clean = path.trim_start_matches('/');
    let row = sqlx::query_as::<_, (Vec<u8>, String)>(
        "SELECT content, content_type FROM blobs WHERE path = $1 LIMIT 1",
    )
    .bind(clean)
    .fetch_optional(&state.pg)
    .await
    .ok()
    .flatten();

    match row {
        Some((bytes, content_type)) => ([(CONTENT_TYPE, content_type)], bytes).into_response(),
        None => StatusCode::NOT_FOUND.into_response(),
    }
}

async fn is_owner(state: &AppState, app_id: &str, user_id: &str) -> bool {
    sqlx::query_scalar::<_, bool>(
        "SELECT EXISTS(SELECT 1 FROM apps WHERE id = $1 AND owner_id = $2 AND deleted_at IS NULL)",
    )
    .bind(app_id)
    .bind(user_id)
    .fetch_one(&state.pg)
    .await
    .unwrap_or(false)
}
