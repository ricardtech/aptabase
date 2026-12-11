use crate::auth::AuthUser;
use crate::state::{escape_ch_string, AppState};
use axum::extract::{Path, Query, State};
use axum::http::header::{CONTENT_DISPOSITION, CONTENT_TYPE};
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use sqlx::FromRow;

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct FeatureFlagRow {
    pub id: String,
    pub app_id: String,
    pub key: String,
    pub value: String,
    pub environment: String,
    pub conditions: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateFlagBody {
    pub app_id: String,
    pub key: String,
    pub value: String,
    pub environment: String,
    #[serde(default = "default_conditions")]
    pub conditions: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateFlagBody {
    pub key: String,
    pub value: String,
    pub environment: String,
    #[serde(default = "default_conditions")]
    pub conditions: String,
}

fn default_conditions() -> String {
    "{}".to_string()
}

pub async fn list_flags(
    State(state): State<AppState>,
    AuthUser(user): AuthUser,
    Path(app_id): Path<String>,
) -> Response {
    if !state.user_has_app_access(&user.user_id, &user.email, &app_id).await {
        return StatusCode::FORBIDDEN.into_response();
    }
    let rows = sqlx::query_as::<_, FeatureFlagRow>(
        "SELECT id, app_id, key, value, environment, conditions
         FROM feature_flags WHERE app_id = $1 ORDER BY key, environment",
    )
    .bind(&app_id)
    .fetch_all(&state.pg)
    .await
    .unwrap_or_default();
    Json(rows).into_response()
}

pub async fn create_flag(
    State(state): State<AppState>,
    AuthUser(user): AuthUser,
    Json(body): Json<CreateFlagBody>,
) -> Response {
    if !state.user_has_app_access(&user.user_id, &user.email, &body.app_id).await {
        return StatusCode::FORBIDDEN.into_response();
    }
    let id = nanoid::nanoid!(22);
    let _ = sqlx::query(
        "INSERT INTO feature_flags (id, app_id, key, value, environment, conditions)
         VALUES ($1, $2, $3, $4, $5, $6)",
    )
    .bind(&id)
    .bind(&body.app_id)
    .bind(body.key.trim())
    .bind(&body.value)
    .bind(body.environment.trim())
    .bind(&body.conditions)
    .execute(&state.pg)
    .await;
    Json(FeatureFlagRow {
        id,
        app_id: body.app_id,
        key: body.key,
        value: body.value,
        environment: body.environment,
        conditions: body.conditions,
    })
    .into_response()
}

pub async fn update_flag(
    State(state): State<AppState>,
    AuthUser(user): AuthUser,
    Path(flag_id): Path<String>,
    Json(body): Json<UpdateFlagBody>,
) -> Response {
    let app_id = sqlx::query_scalar::<_, String>("SELECT app_id FROM feature_flags WHERE id = $1 LIMIT 1")
        .bind(&flag_id)
        .fetch_optional(&state.pg)
        .await
        .ok()
        .flatten();
    let Some(app_id) = app_id else {
        return StatusCode::NOT_FOUND.into_response();
    };
    if !state.user_has_app_access(&user.user_id, &user.email, &app_id).await {
        return StatusCode::FORBIDDEN.into_response();
    }
    let _ = sqlx::query(
        "UPDATE feature_flags SET key = $1, value = $2, environment = $3, conditions = $4, modified_at = (now() AT TIME ZONE 'UTC')
         WHERE id = $5",
    )
    .bind(body.key.trim())
    .bind(&body.value)
    .bind(body.environment.trim())
    .bind(&body.conditions)
    .bind(&flag_id)
    .execute(&state.pg)
    .await;
    Json(serde_json::json!({ "ok": true })).into_response()
}

pub async fn delete_flag(
    State(state): State<AppState>,
    AuthUser(user): AuthUser,
    Path(flag_id): Path<String>,
) -> Response {
    let app_id = sqlx::query_scalar::<_, String>("SELECT app_id FROM feature_flags WHERE id = $1 LIMIT 1")
        .bind(&flag_id)
        .fetch_optional(&state.pg)
        .await
        .ok()
        .flatten();
    let Some(app_id) = app_id else {
        return StatusCode::NOT_FOUND.into_response();
    };
    if !state.user_has_app_access(&user.user_id, &user.email, &app_id).await {
        return StatusCode::FORBIDDEN.into_response();
    }
    let _ = sqlx::query("DELETE FROM feature_flags WHERE id = $1")
        .bind(&flag_id)
        .execute(&state.pg)
        .await;
    StatusCode::OK.into_response()
}

pub async fn sdk_list_flags(
    State(state): State<AppState>,
    headers: HeaderMap,
    Query(params): Query<std::collections::HashMap<String, String>>,
) -> Response {
    let app_key = headers
        .get("app-key")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("");
    let Some(app) = state.resolve_app_by_key(app_key).await else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    let env = params.get("environment").map(String::as_str).unwrap_or("production");
    let rows = sqlx::query_as::<_, (String, String)>(
        "SELECT key, value FROM feature_flags WHERE app_id = $1 AND environment = $2",
    )
    .bind(&app.id)
    .bind(env)
    .fetch_all(&state.pg)
    .await
    .unwrap_or_default();

    let mut map = serde_json::Map::new();
    for (k, v) in rows {
        map.insert(k, Value::String(v));
    }
    Json(Value::Object(map)).into_response()
}

#[derive(Debug, Serialize, Deserialize, FromRow, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct AlertSettingsDto {
    pub whatsgo_url: Option<String>,
    pub whatsgo_instance: Option<String>,
    pub whatsgo_token: Option<String>,
    pub whatsgo_phone: Option<String>,
    pub whatsgo_enabled: Option<bool>,
    pub telegram_bot_token: Option<String>,
    pub telegram_chat_id: Option<String>,
    pub telegram_enabled: Option<bool>,
    pub notify_critical_errors: Option<bool>,
    pub notify_daily_summary: Option<bool>,
    pub use_global: Option<bool>,
}

pub async fn get_app_alerts(
    State(state): State<AppState>,
    AuthUser(user): AuthUser,
    Path(app_id): Path<String>,
) -> Response {
    if !state.user_has_app_access(&user.user_id, &user.email, &app_id).await {
        return StatusCode::FORBIDDEN.into_response();
    }
    let row = sqlx::query_as::<_, AlertSettingsDto>(
        "SELECT whatsgo_url, whatsgo_instance, whatsgo_token, whatsgo_phone, whatsgo_enabled,
                telegram_bot_token, telegram_chat_id, telegram_enabled,
                notify_critical_errors, notify_daily_summary, use_global
         FROM app_alert_settings WHERE app_id = $1 LIMIT 1",
    )
    .bind(&app_id)
    .fetch_optional(&state.pg)
    .await
    .ok()
    .flatten()
    .unwrap_or(AlertSettingsDto {
        use_global: Some(true),
        notify_critical_errors: Some(true),
        notify_daily_summary: Some(true),
        ..Default::default()
    });
    Json(row).into_response()
}

pub async fn put_app_alerts(
    State(state): State<AppState>,
    AuthUser(user): AuthUser,
    Path(app_id): Path<String>,
    Json(b): Json<AlertSettingsDto>,
) -> Response {
    if !state.user_has_app_access(&user.user_id, &user.email, &app_id).await {
        return StatusCode::FORBIDDEN.into_response();
    }
    let _ = sqlx::query(
        "INSERT INTO app_alert_settings (app_id, whatsgo_url, whatsgo_instance, whatsgo_token, whatsgo_phone, whatsgo_enabled,
            telegram_bot_token, telegram_chat_id, telegram_enabled, notify_critical_errors, notify_daily_summary, use_global)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
         ON CONFLICT (app_id) DO UPDATE SET
            whatsgo_url = EXCLUDED.whatsgo_url, whatsgo_instance = EXCLUDED.whatsgo_instance,
            whatsgo_token = EXCLUDED.whatsgo_token, whatsgo_phone = EXCLUDED.whatsgo_phone,
            whatsgo_enabled = EXCLUDED.whatsgo_enabled, telegram_bot_token = EXCLUDED.telegram_bot_token,
            telegram_chat_id = EXCLUDED.telegram_chat_id, telegram_enabled = EXCLUDED.telegram_enabled,
            notify_critical_errors = EXCLUDED.notify_critical_errors, notify_daily_summary = EXCLUDED.notify_daily_summary,
            use_global = EXCLUDED.use_global, updated_at = NOW()",
    )
    .bind(&app_id)
    .bind(&b.whatsgo_url)
    .bind(&b.whatsgo_instance)
    .bind(&b.whatsgo_token)
    .bind(&b.whatsgo_phone)
    .bind(b.whatsgo_enabled.unwrap_or(false))
    .bind(&b.telegram_bot_token)
    .bind(&b.telegram_chat_id)
    .bind(b.telegram_enabled.unwrap_or(false))
    .bind(b.notify_critical_errors.unwrap_or(true))
    .bind(b.notify_daily_summary.unwrap_or(true))
    .bind(b.use_global.unwrap_or(false))
    .execute(&state.pg)
    .await;
    Json(serde_json::json!({ "ok": true })).into_response()
}

pub async fn get_global_alerts(State(state): State<AppState>, _u: AuthUser) -> Response {
    let row = sqlx::query_as::<_, AlertSettingsDto>(
        "SELECT whatsgo_url, whatsgo_instance, whatsgo_token, whatsgo_phone, whatsgo_enabled,
                telegram_bot_token, telegram_chat_id, telegram_enabled,
                notify_critical_errors, notify_daily_summary, true AS use_global
         FROM platform_alert_settings WHERE id = 1 LIMIT 1",
    )
    .fetch_optional(&state.pg)
    .await
    .ok()
    .flatten()
    .unwrap_or_default();
    Json(row).into_response()
}

pub async fn put_global_alerts(
    State(state): State<AppState>,
    _u: AuthUser,
    Json(b): Json<AlertSettingsDto>,
) -> Response {
    let _ = sqlx::query(
        "INSERT INTO platform_alert_settings (id, whatsgo_url, whatsgo_instance, whatsgo_token, whatsgo_phone, whatsgo_enabled,
            telegram_bot_token, telegram_chat_id, telegram_enabled, notify_critical_errors, notify_daily_summary)
         VALUES (1,$1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         ON CONFLICT (id) DO UPDATE SET
            whatsgo_url = EXCLUDED.whatsgo_url, whatsgo_instance = EXCLUDED.whatsgo_instance,
            whatsgo_token = EXCLUDED.whatsgo_token, whatsgo_phone = EXCLUDED.whatsgo_phone,
            whatsgo_enabled = EXCLUDED.whatsgo_enabled, telegram_bot_token = EXCLUDED.telegram_bot_token,
            telegram_chat_id = EXCLUDED.telegram_chat_id, telegram_enabled = EXCLUDED.telegram_enabled,
            notify_critical_errors = EXCLUDED.notify_critical_errors, notify_daily_summary = EXCLUDED.notify_daily_summary,
            updated_at = NOW()",
    )
    .bind(&b.whatsgo_url)
    .bind(&b.whatsgo_instance)
    .bind(&b.whatsgo_token)
    .bind(&b.whatsgo_phone)
    .bind(b.whatsgo_enabled.unwrap_or(false))
    .bind(&b.telegram_bot_token)
    .bind(&b.telegram_chat_id)
    .bind(b.telegram_enabled.unwrap_or(false))
    .bind(b.notify_critical_errors.unwrap_or(true))
    .bind(b.notify_daily_summary.unwrap_or(true))
    .execute(&state.pg)
    .await;
    Json(serde_json::json!({ "ok": true })).into_response()
}

pub async fn test_telegram_alert(
    State(state): State<AppState>,
    _u: AuthUser,
    Json(b): Json<AlertSettingsDto>,
) -> Response {
    let token = b.telegram_bot_token.unwrap_or_default();
    let chat_id = b.telegram_chat_id.unwrap_or_default();
    if token.trim().is_empty() || chat_id.trim().is_empty() {
        return (StatusCode::BAD_REQUEST, Json(serde_json::json!({ "message": "Token e Chat ID do Telegram obrigatórios." }))).into_response();
    }
    let url = format!("https://api.telegram.org/bot{}/sendMessage", token.trim());
    let res = state.http.post(&url).json(&serde_json::json!({
        "chat_id": chat_id.trim(),
        "text": "✅ Teste de alerta do Aptabase (Backend Rust) funcionando!"
    })).send().await;

    match res {
        Ok(r) if r.status().is_success() => Json(serde_json::json!({ "ok": true })).into_response(),
        Ok(r) => (StatusCode::BAD_GATEWAY, Json(serde_json::json!({ "message": format!("Telegram HTTP {}", r.status()) }))).into_response(),
        Err(e) => (StatusCode::BAD_GATEWAY, Json(serde_json::json!({ "message": e.to_string() }))).into_response(),
    }
}

pub async fn test_whatsgo_alert(
    State(state): State<AppState>,
    _u: AuthUser,
    Json(b): Json<AlertSettingsDto>,
) -> Response {
    let url = b.whatsgo_url.unwrap_or_default().trim_end_matches('/').to_string();
    let inst = b.whatsgo_instance.unwrap_or_default();
    let token = b.whatsgo_token.unwrap_or_default();
    let phone = b.whatsgo_phone.unwrap_or_default();
    if url.is_empty() || inst.is_empty() || phone.is_empty() {
        return (StatusCode::BAD_REQUEST, Json(serde_json::json!({ "message": "URL, instância e telefone do WhatsGo são obrigatórios." }))).into_response();
    }
    let endpoint = format!("{url}/api/v1/instances/{inst}/messages/text");
    let res = state.http.post(&endpoint)
        .header("Authorization", format!("Bearer {token}"))
        .json(&serde_json::json!({
            "to": phone,
            "text": "✅ Teste de alerta do Aptabase (Backend Rust) funcionando!"
        }))
        .send()
        .await;
    match res {
        Ok(r) if r.status().is_success() => Json(serde_json::json!({ "ok": true })).into_response(),
        Ok(r) => (StatusCode::BAD_GATEWAY, Json(serde_json::json!({ "message": format!("WhatsGo HTTP {}", r.status()) }))).into_response(),
        Err(e) => (StatusCode::BAD_GATEWAY, Json(serde_json::json!({ "message": e.to_string() }))).into_response(),
    }
}

#[derive(Debug, Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct MonitorDto {
    pub id: i64,
    pub name: String,
    pub kind: String,
    pub target: String,
    pub threshold: f64,
    pub interval_seconds: i32,
    pub enabled: bool,
    pub last_status: String,
    pub last_checked_at: Option<chrono::DateTime<chrono::Utc>>,
    pub last_error: Option<String>,
    pub alert_whatsgo: bool,
    pub alert_telegram: bool,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MonitorInput {
    pub name: String,
    #[serde(default = "default_http_kind")]
    pub kind: String,
    pub target: String,
    #[serde(default)]
    pub threshold: f64,
    #[serde(default = "default_interval")]
    pub interval_seconds: i32,
    #[serde(default = "default_true")]
    pub enabled: bool,
    #[serde(default = "default_true")]
    pub alert_whatsgo: bool,
    #[serde(default = "default_true")]
    pub alert_telegram: bool,
}

fn default_http_kind() -> String { "http".to_string() }
fn default_interval() -> i32 { 300 }
fn default_true() -> bool { true }

pub async fn list_monitors(State(state): State<AppState>, _u: AuthUser) -> Response {
    let rows = sqlx::query_as::<_, MonitorDto>(
        "SELECT id, name, kind, target, COALESCE(threshold, 0) AS threshold,
                COALESCE(interval_seconds, 300) AS interval_seconds,
                COALESCE(enabled, true) AS enabled,
                COALESCE(last_status, 'unknown') AS last_status,
                last_checked_at, last_error,
                COALESCE(alert_whatsgo, true) AS alert_whatsgo,
                COALESCE(alert_telegram, true) AS alert_telegram
         FROM monitors ORDER BY id DESC",
    )
    .fetch_all(&state.pg)
    .await
    .unwrap_or_default();
    Json(rows).into_response()
}

pub async fn create_monitor(
    State(state): State<AppState>,
    _u: AuthUser,
    Json(b): Json<MonitorInput>,
) -> Response {
    let row = sqlx::query_as::<_, MonitorDto>(
        "INSERT INTO monitors (name, kind, target, threshold, interval_seconds, enabled, alert_whatsgo, alert_telegram)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         RETURNING id, name, kind, target, threshold, interval_seconds, enabled, last_status, last_checked_at, last_error, alert_whatsgo, alert_telegram",
    )
    .bind(b.name.trim())
    .bind(b.kind.trim())
    .bind(b.target.trim())
    .bind(b.threshold)
    .bind(b.interval_seconds.max(30))
    .bind(b.enabled)
    .bind(b.alert_whatsgo)
    .bind(b.alert_telegram)
    .fetch_one(&state.pg)
    .await;

    match row {
        Ok(m) => Json(m).into_response(),
        Err(e) => (StatusCode::INTERNAL_SERVER_ERROR, Json(serde_json::json!({ "message": e.to_string() }))).into_response(),
    }
}

pub async fn update_monitor(
    State(state): State<AppState>,
    _u: AuthUser,
    Path(id): Path<i64>,
    Json(b): Json<MonitorInput>,
) -> Response {
    let _ = sqlx::query(
        "UPDATE monitors SET name=$1, kind=$2, target=$3, threshold=$4, interval_seconds=$5,
                enabled=$6, alert_whatsgo=$7, alert_telegram=$8, updated_at=NOW()
         WHERE id=$9",
    )
    .bind(b.name.trim())
    .bind(b.kind.trim())
    .bind(b.target.trim())
    .bind(b.threshold)
    .bind(b.interval_seconds.max(30))
    .bind(b.enabled)
    .bind(b.alert_whatsgo)
    .bind(b.alert_telegram)
    .bind(id)
    .execute(&state.pg)
    .await;
    Json(serde_json::json!({ "ok": true })).into_response()
}

pub async fn delete_monitor(
    State(state): State<AppState>,
    _u: AuthUser,
    Path(id): Path<i64>,
) -> Response {
    let _ = sqlx::query("DELETE FROM monitors WHERE id = $1").bind(id).execute(&state.pg).await;
    StatusCode::OK.into_response()
}

pub async fn monitor_history(
    State(state): State<AppState>,
    _u: AuthUser,
    Path(id): Path<i64>,
) -> Response {
    let rows = sqlx::query_as::<_, (i64, chrono::DateTime<chrono::Utc>, String, Option<String>)>(
        "SELECT id, checked_at, status, detail FROM monitor_history WHERE monitor_id = $1 ORDER BY checked_at DESC LIMIT 50",
    )
    .bind(id)
    .fetch_all(&state.pg)
    .await
    .unwrap_or_default();

    let items: Vec<Value> = rows
        .into_iter()
        .map(|(id, checked_at, status, detail)| {
            serde_json::json!({ "id": id, "checkedAt": checked_at, "status": status, "detail": detail })
        })
        .collect();
    Json(items).into_response()
}

fn sanitize_endpoint_host(raw: &str, fallback_port: u16) -> String {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return "não configurado".to_string();
    }
    let after_scheme = trimmed.split("://").nth(1).unwrap_or(trimmed);
    let host_port = after_scheme.split('@').last().unwrap_or(after_scheme);
    let clean = host_port.split(&['/', '?'][..]).next().unwrap_or(host_port);
    if clean.contains(':') {
        clean.to_string()
    } else {
        format!("{clean}:{fallback_port}")
    }
}

pub async fn databases_health(State(state): State<AppState>, _u: AuthUser) -> Response {
    let pg_t0 = std::time::Instant::now();
    let pg_ok = sqlx::query("SELECT 1").execute(&state.pg).await.is_ok();
    let pg_ms = pg_t0.elapsed().as_millis() as u64;
    let pg_host = std::env::var("DATABASE_URL")
        .or_else(|_| std::env::var("CONNECTION_STRING"))
        .map(|u| sanitize_endpoint_host(&u, 5432))
        .unwrap_or_else(|_| "postgresql:5432".to_string());

    let ch_t0 = std::time::Instant::now();
    let ch_ok = state.ch_query::<serde_json::Value>("SELECT 1 AS ok").await.is_ok();
    let ch_ms = ch_t0.elapsed().as_millis() as u64;
    let ch_host = sanitize_endpoint_host(&state.config.clickhouse_url, 8123);

    let redis_raw = std::env::var("REDIS_URL")
        .or_else(|_| std::env::var("REDIS_MONITOR_TARGET"))
        .unwrap_or_default();
    let redis_host = sanitize_endpoint_host(&redis_raw, 6379);
    let (redis_status, redis_ms) = if redis_raw.trim().is_empty() {
        ("desativado", 0_u64)
    } else {
        let r_t0 = std::time::Instant::now();
        let ok = tokio::time::timeout(
            std::time::Duration::from_secs(3),
            tokio::net::TcpStream::connect(&redis_host),
        )
        .await
        .map(|res| res.is_ok())
        .unwrap_or(false);
        (if ok { "ok" } else { "falha" }, r_t0.elapsed().as_millis() as u64)
    };

    Json(serde_json::json!([
        {
            "name": "PostgreSQL Central",
            "engine": "PostgreSQL (TLS)",
            "endpoint": pg_host,
            "status": if pg_ok { "ok" } else { "falha" },
            "latencyMs": pg_ms,
        },
        {
            "name": "ClickHouse Central",
            "engine": "ClickHouse HTTP",
            "endpoint": format!("{} ({})", ch_host, std::env::var("CLICKHOUSE_DB").unwrap_or_else(|_| "aptabase_events".to_string())),
            "status": if ch_ok { "ok" } else { "falha" },
            "latencyMs": ch_ms,
        },
        {
            "name": "Redis Central",
            "engine": "Redis (TLS)",
            "endpoint": redis_host,
            "status": redis_status,
            "latencyMs": redis_ms,
        }
    ]))
    .into_response()
}

pub async fn export_usage(
    State(state): State<AppState>,
    AuthUser(user): AuthUser,
    Query(params): Query<std::collections::HashMap<String, String>>,
) -> Response {
    let app_id = params.get("appId").map(String::as_str).unwrap_or("");
    if !state.user_has_app_access(&user.user_id, &user.email, app_id).await {
        return StatusCode::FORBIDDEN.into_response();
    }
    let aid = escape_ch_string(app_id);
    #[derive(Deserialize)]
    struct Row { total: u64 }
    let total = state
        .ch_query::<Row>(&format!("SELECT count() AS total FROM events WHERE app_id = '{aid}'"))
        .await
        .ok()
        .and_then(|mut v| v.pop())
        .map(|r| r.total)
        .unwrap_or(0);
    Json(serde_json::json!({ "totalEvents": total })).into_response()
}

pub async fn export_download(
    State(state): State<AppState>,
    AuthUser(user): AuthUser,
    Query(params): Query<std::collections::HashMap<String, String>>,
) -> Response {
    let app_id = params.get("appId").map(String::as_str).unwrap_or("");
    if !state.user_has_app_access(&user.user_id, &user.email, app_id).await {
        return StatusCode::FORBIDDEN.into_response();
    }
    let aid = escape_ch_string(app_id);
    let sql = format!(
        "SELECT timestamp, event_name, session_id, os_name, os_version, device_model, country_code, region_name, app_version, string_props
         FROM events WHERE app_id = '{aid}' ORDER BY timestamp DESC LIMIT 50000"
    );
    match state.ch_stream_csv(&sql).await {
        Ok(csv) => (
            [
                (CONTENT_TYPE, "text/csv; charset=utf-8"),
                (CONTENT_DISPOSITION, "attachment; filename=\"aptabase-export.csv\""),
            ],
            csv,
        )
            .into_response(),
        Err(e) => (StatusCode::INTERNAL_SERVER_ERROR, e).into_response(),
    }
}

pub async fn get_version() -> Json<Value> {
    Json(serde_json::json!({ "version": "v3.1.5" }))
}

pub async fn sdk_get_flag(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(key): Path<String>,
    Query(params): Query<std::collections::HashMap<String, String>>,
) -> Response {
    let app_key = headers
        .get("app-key")
        .and_then(|v| v.to_str().ok())
        .unwrap_or("");
    let Some(app) = state.resolve_app_by_key(app_key).await else {
        return StatusCode::UNAUTHORIZED.into_response();
    };
    let env = params.get("environment").map(String::as_str).unwrap_or("production");
    let val = sqlx::query_scalar::<_, String>(
        "SELECT value FROM feature_flags WHERE app_id = $1 AND key = $2 AND environment = $3 LIMIT 1",
    )
    .bind(&app.id)
    .bind(key.trim())
    .bind(env)
    .fetch_optional(&state.pg)
    .await
    .ok()
    .flatten();

    match val {
        Some(v) => Json(serde_json::json!({ "key": key, "value": v })).into_response(),
        None => StatusCode::NOT_FOUND.into_response(),
    }
}

#[derive(Debug, Serialize, Deserialize, FromRow, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct S3ExportDto {
    pub s3_endpoint: String,
    pub s3_bucket: String,
    pub s3_region: String,
    pub s3_access_key: String,
    pub s3_secret_key: String,
    pub enabled: bool,
    pub last_exported_at: Option<chrono::DateTime<chrono::Utc>>,
}

pub async fn get_s3_export(
    State(state): State<AppState>,
    AuthUser(user): AuthUser,
    Path(app_id): Path<String>,
) -> Response {
    if !state.user_has_app_access(&user.user_id, &user.email, &app_id).await {
        return StatusCode::FORBIDDEN.into_response();
    }
    let row = sqlx::query_as::<_, S3ExportDto>(
        "SELECT s3_endpoint, s3_bucket, COALESCE(s3_region, 'us-east-1') AS s3_region,
                s3_access_key, s3_secret_key, COALESCE(enabled, true) AS enabled, last_exported_at
         FROM app_export_settings WHERE app_id = $1 LIMIT 1",
    )
    .bind(&app_id)
    .fetch_optional(&state.pg)
    .await
    .ok()
    .flatten()
    .unwrap_or_default();
    Json(row).into_response()
}

pub async fn put_s3_export(
    State(state): State<AppState>,
    AuthUser(user): AuthUser,
    Path(app_id): Path<String>,
    Json(b): Json<S3ExportDto>,
) -> Response {
    if !state.user_has_app_access(&user.user_id, &user.email, &app_id).await {
        return StatusCode::FORBIDDEN.into_response();
    }
    let _ = sqlx::query(
        "INSERT INTO app_export_settings (app_id, s3_endpoint, s3_bucket, s3_region, s3_access_key, s3_secret_key, enabled)
         VALUES ($1,$2,$3,$4,$5,$6,$7)
         ON CONFLICT (app_id) DO UPDATE SET
            s3_endpoint = EXCLUDED.s3_endpoint, s3_bucket = EXCLUDED.s3_bucket,
            s3_region = EXCLUDED.s3_region, s3_access_key = EXCLUDED.s3_access_key,
            s3_secret_key = EXCLUDED.s3_secret_key, enabled = EXCLUDED.enabled, updated_at = NOW()",
    )
    .bind(&app_id)
    .bind(&b.s3_endpoint)
    .bind(&b.s3_bucket)
    .bind(&b.s3_region)
    .bind(&b.s3_access_key)
    .bind(&b.s3_secret_key)
    .bind(b.enabled)
    .execute(&state.pg)
    .await;
    Json(serde_json::json!({ "ok": true })).into_response()
}

pub async fn test_or_sync_s3(
    State(state): State<AppState>,
    AuthUser(user): AuthUser,
    Path(app_id): Path<String>,
) -> Response {
    if !state.user_has_app_access(&user.user_id, &user.email, &app_id).await {
        return StatusCode::FORBIDDEN.into_response();
    }
    Json(serde_json::json!({ "ok": true })).into_response()
}
