use crate::state::{
    AppState, BandwidthSample, ClickHouseErrorRow, ClickHouseEventRow, GeoLocation,
};
use axum::extract::State;
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use chrono::{DateTime, Duration, Utc};
use serde::Deserialize;
use serde_json::{Map, Value};

#[derive(Debug, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct SystemProps {
    pub is_debug: bool,
    pub os_name: String,
    pub os_version: String,
    pub device_model: String,
    pub locale: String,
    pub app_version: String,
    pub app_build_number: String,
    pub engine_name: String,
    pub engine_version: String,
    pub sdk_version: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EventBody {
    pub timestamp: Option<String>,
    pub session_id: Option<String>,
    pub event_name: String,
    #[serde(default)]
    pub system_props: SystemProps,
    pub props: Option<Value>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ErrorBody {
    pub timestamp: Option<String>,
    pub session_id: Option<String>,
    pub error_message: String,
    #[serde(default)]
    pub error_type: String,
    #[serde(default)]
    pub stack_trace: String,
    #[serde(default)]
    pub platform: String,
    #[serde(default)]
    pub os_name: String,
    #[serde(default)]
    pub os_version: String,
    #[serde(default)]
    pub app_version: String,
    #[serde(default)]
    pub sdk_version: String,
    #[serde(default)]
    pub severity: String,
    #[serde(default)]
    pub kind: String,
}

pub async fn ingest_single(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(body): Json<EventBody>,
) -> Response {
    let app_key = header_str(&headers, "app-key");
    let Some(app) = state.resolve_app_by_key(&app_key).await else {
        return (
            StatusCode::UNAUTHORIZED,
            Json(serde_json::json!({ "message": "App-Key inválida." })),
        )
            .into_response();
    };

    let ua = header_str(&headers, "user-agent");
    if is_bot_or_crawler(&ua) {
        return Json(serde_json::json!({})).into_response();
    }

    if let Some(row) = build_event_row(&state, &app.id, &headers, &ua, body).await {
        if state.event_tx.try_send(row).is_err() {
            tracing::warn!("Buffer de ingestão cheio; evento descartado.");
        } else if !app.has_events {
            let pg = state.pg.clone();
            let app_id = app.id.clone();
            tokio::spawn(async move {
                let _ = sqlx::query("UPDATE apps SET has_events = true WHERE id = $1 AND has_events = false")
                    .bind(&app_id)
                    .execute(&pg)
                    .await;
            });
        }
        let _ = state.bandwidth_tx.try_send(BandwidthSample {
            app_id: app.id,
            inbound: 512,
            outbound: 64,
        });
    }

    Json(serde_json::json!({})).into_response()
}

pub async fn ingest_batch(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(events): Json<Vec<EventBody>>,
) -> Response {
    if events.len() > 25 {
        return (
            StatusCode::BAD_REQUEST,
            format!("Too many events ({}) in a single request. Maximum is 25.", events.len()),
        )
            .into_response();
    }

    let app_key = header_str(&headers, "app-key");
    let Some(app) = state.resolve_app_by_key(&app_key).await else {
        return (
            StatusCode::UNAUTHORIZED,
            Json(serde_json::json!({ "message": "App-Key inválida." })),
        )
            .into_response();
    };

    let ua = header_str(&headers, "user-agent");
    if is_bot_or_crawler(&ua) {
        return Json(serde_json::json!({})).into_response();
    }

    let mut sent = 0usize;
    for body in events {
        if let Some(row) = build_event_row(&state, &app.id, &headers, &ua, body).await {
            if state.event_tx.try_send(row).is_ok() {
                sent += 1;
            }
        }
    }

    if sent > 0 && !app.has_events {
        let pg = state.pg.clone();
        let app_id = app.id.clone();
        tokio::spawn(async move {
            let _ = sqlx::query("UPDATE apps SET has_events = true WHERE id = $1 AND has_events = false")
                .bind(&app_id)
                .execute(&pg)
                .await;
        });
    }

    let _ = state.bandwidth_tx.try_send(BandwidthSample {
        app_id: app.id,
        inbound: (sent as i64) * 512,
        outbound: 64,
    });

    Json(serde_json::json!({})).into_response()
}

pub async fn ingest_error(
    State(state): State<AppState>,
    headers: HeaderMap,
    Json(body): Json<ErrorBody>,
) -> Response {
    let app_key = header_str(&headers, "app-key");
    let Some(app) = state.resolve_app_by_key(&app_key).await else {
        return (
            StatusCode::UNAUTHORIZED,
            Json(serde_json::json!({ "message": "App-Key inválida." })),
        )
            .into_response();
    };

    let ts = parse_event_timestamp(body.timestamp.as_deref());
    let ttl = ts + Duration::days(state.config.events_retention_days);
    let error_id = nanoid::nanoid!(22);

    let row = ClickHouseErrorRow {
        error_id: error_id.clone(),
        app_id: app.id,
        timestamp: ts.format("%Y-%m-%d %H:%M:%S").to_string(),
        error_message: body.error_message,
        error_type: if body.error_type.is_empty() {
            "Error".to_string()
        } else {
            body.error_type
        },
        stack_trace: body.stack_trace,
        platform: body.platform,
        os_name: body.os_name,
        os_version: body.os_version,
        app_version: body.app_version,
        sdk_version: body.sdk_version,
        session_id: body.session_id.unwrap_or_else(|| nanoid::nanoid!(22)),
        severity: if body.severity.is_empty() {
            "error".to_string()
        } else {
            body.severity
        },
        kind: if body.kind.is_empty() {
            "unhandled".to_string()
        } else {
            body.kind
        },
        ttl: ttl.format("%Y-%m-%d %H:%M:%S").to_string(),
    };

    if state.error_tx.try_send(row).is_err() {
        tracing::warn!("Buffer de erros cheio; erro descartado.");
    }

    Json(serde_json::json!({ "errorId": error_id })).into_response()
}

async fn build_event_row(
    state: &AppState,
    app_id: &str,
    headers: &HeaderMap,
    ua: &str,
    mut body: EventBody,
) -> Option<ClickHouseEventRow> {
    let event_name = body.event_name.trim().to_string();
    if event_name.is_empty() || event_name.len() > 255 {
        return None;
    }

    enrich_os_and_browser(&mut body.system_props, ua);

    let conn_ip = resolve_client_ip(headers);
    let mut client_ip = conn_ip.clone();

    let mut install_id = String::new();
    let mut custom_city = String::new();
    let mut custom_state = String::new();
    let mut custom_country = String::new();

    let mut str_props = Map::new();
    let mut num_props = Map::new();

    if let Some(Value::Object(map)) = body.props.take() {
        for (k, v) in map {
            let kl = k.trim().to_lowercase();
            match v {
                Value::String(s) => {
                    let trimmed = s.trim().to_string();
                    if (kl == "ip do cliente" || kl == "ip")
                        && !trimmed.is_empty()
                        && !trimmed.starts_with("127.")
                        && !trimmed.starts_with("::1")
                    {
                        client_ip = trimmed.clone();
                    } else if kl == "cidade" {
                        custom_city = trimmed.clone();
                    } else if kl == "estado" {
                        custom_state = trimmed.clone();
                    } else if kl == "país" || kl == "pais" {
                        custom_country = trimmed.to_uppercase();
                    } else if (kl == "install_id"
                        || kl == "código do dispositivo"
                        || kl == "codigo do dispositivo"
                        || kl == "device_id")
                        && install_id.is_empty()
                    {
                        install_id = trimmed.clone();
                    }
                    str_props.insert(k, Value::String(trimmed));
                }
                Value::Number(n) => {
                    num_props.insert(k, Value::Number(n));
                }
                Value::Bool(b) => {
                    str_props.insert(k, Value::String(b.to_string()));
                }
                _ => {}
            }
        }
    }

    let referrer = header_str(headers, "referer");
    if !referrer.is_empty() && !str_props.contains_key("referrer") {
        str_props.insert("referrer".to_string(), Value::String(referrer));
    }

    let is_proxied = !client_ip.is_empty() && client_ip != conn_ip;
    let mut loc = if !is_proxied {
        let cf_country = header_str(headers, "cf-ipcountry").to_uppercase();
        let cf_city = header_str(headers, "cf-ipcity");
        let cf_region = header_str(headers, "cf-region");
        if !cf_country.is_empty() && !cf_city.is_empty() {
            let mut parts = vec![cf_city.clone()];
            if !cf_region.is_empty() {
                parts.push(cf_region);
            }
            GeoLocation {
                country_code: cf_country,
                region_name: parts.join(" · "),
                city: cf_city,
                ..Default::default()
            }
        } else {
            resolve_geo_cached(state, &client_ip).await
        }
    } else {
        resolve_geo_cached(state, &client_ip).await
    };

    if !custom_city.is_empty() {
        let mut parts = vec![custom_city.clone()];
        if !custom_state.is_empty() {
            parts.push(custom_state);
        }
        loc.city = custom_city;
        loc.region_name = parts.join(" · ");
        if !custom_country.is_empty() {
            loc.country_code = custom_country;
        } else if loc.country_code.is_empty() {
            loc.country_code = "BR".to_string();
        }
    }

    if !client_ip.is_empty()
        && !str_props.contains_key("IP do Cliente")
        && !str_props.contains_key("ip")
        && !str_props.contains_key("client_ip")
    {
        str_props.insert("IP do Cliente".to_string(), Value::String(client_ip.clone()));
    }

    let ts = parse_event_timestamp(body.timestamp.as_deref());
    let ttl = ts + Duration::days(state.config.events_retention_days);
    let session_id = body
        .session_id
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| nanoid::nanoid!(22));

    let string_props_json = serde_json::to_string(&Value::Object(str_props)).unwrap_or_else(|_| "{}".to_string());
    let numeric_props_json = serde_json::to_string(&Value::Object(num_props)).unwrap_or_else(|_| "{}".to_string());

    Some(ClickHouseEventRow {
        app_id: app_id.to_string(),
        timestamp: ts.format("%Y-%m-%d %H:%M:%S").to_string(),
        event_name,
        user_id: String::new(),
        session_id,
        os_name: body.system_props.os_name,
        os_version: body.system_props.os_version,
        device_model: body.system_props.device_model,
        install_id,
        locale: body.system_props.locale,
        app_version: body.system_props.app_version,
        app_build_number: body.system_props.app_build_number,
        engine_name: body.system_props.engine_name,
        engine_version: body.system_props.engine_version,
        sdk_version: body.system_props.sdk_version,
        country_code: loc.country_code,
        region_name: loc.region_name,
        city: loc.city,
        string_props: string_props_json,
        numeric_props: numeric_props_json,
        ttl: ttl.format("%Y-%m-%d %H:%M:%S").to_string(),
    })
}

async fn resolve_geo_cached(state: &AppState, ip: &str) -> GeoLocation {
    if ip.is_empty() {
        return GeoLocation::default();
    }
    if let Some(cached) = state.geo_cache.get(ip).await {
        return cached;
    }
    let loc = state.lookup_geo_local(ip);
    state.geo_cache.insert(ip.to_string(), loc.clone()).await;
    loc
}

fn parse_event_timestamp(raw: Option<&str>) -> DateTime<Utc> {
    if let Some(s) = raw.map(str::trim).filter(|s| !s.is_empty()) {
        if let Ok(dt) = DateTime::parse_from_rfc3339(s) {
            return dt.with_timezone(&Utc);
        }
    }
    Utc::now()
}

fn header_str(headers: &HeaderMap, name: &str) -> String {
    headers
        .get(name)
        .and_then(|v| v.to_str().ok())
        .map(str::trim)
        .unwrap_or("")
        .to_string()
}

fn resolve_client_ip(headers: &HeaderMap) -> String {
    for h in ["cf-connecting-ip", "x-forwarded-for", "x-real-ip"] {
        let val = header_str(headers, h);
        if !val.is_empty() {
            return val.split(',').next().unwrap_or("").trim().to_string();
        }
    }
    String::new()
}

fn is_bot_or_crawler(ua: &str) -> bool {
    let low = ua.to_lowercase();
    low.contains("bot/")
        || low.contains("googlebot")
        || low.contains("bingbot")
        || low.contains("crawler")
        || low.contains("spider")
        || low.contains("headlesschrome")
}

fn enrich_os_and_browser(sys: &mut SystemProps, ua: &str) {
    if !sys.os_name.is_empty() && !sys.os_name.eq_ignore_ascii_case("web") {
        return;
    }
    let low = ua.to_lowercase();
    if sys.os_name.is_empty() {
        if low.contains("android") {
            sys.os_name = "Android".to_string();
        } else if low.contains("iphone") || low.contains("ipad") {
            sys.os_name = "iOS".to_string();
        } else if low.contains("windows") {
            sys.os_name = "Windows".to_string();
        } else if low.contains("mac os") || low.contains("macintosh") {
            sys.os_name = "macOS".to_string();
        } else if low.contains("linux") {
            sys.os_name = "Linux".to_string();
        } else {
            sys.os_name = "Web".to_string();
        }
    }
    if sys.engine_name.is_empty() {
        if low.contains("edg/") {
            sys.engine_name = "Edge".to_string();
        } else if low.contains("chrome/") {
            sys.engine_name = "Chrome".to_string();
        } else if low.contains("firefox/") {
            sys.engine_name = "Firefox".to_string();
        } else if low.contains("safari/") {
            sys.engine_name = "Safari".to_string();
        }
    }
}
