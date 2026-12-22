use crate::auth::AuthUser;
use crate::state::{escape_ch_string, AppState};
use axum::extract::{Path, Query, State};
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::Json;
use chrono::{DateTime, NaiveDateTime, TimeZone, Utc};
use serde::{Deserialize, Deserializer, Serialize};
use serde_json::Value;

fn de_f64<'de, D: Deserializer<'de>>(d: D) -> Result<f64, D::Error> {
    let v = Value::deserialize(d)?;
    Ok(match v {
        Value::Number(n) => n.as_f64().unwrap_or(0.0),
        Value::String(s) => s.parse::<f64>().unwrap_or(0.0),
        _ => 0.0,
    })
}

fn de_u64<'de, D: Deserializer<'de>>(d: D) -> Result<u64, D::Error> {
    let v = Value::deserialize(d)?;
    Ok(match v {
        Value::Number(n) => n.as_u64().or_else(|| n.as_f64().map(|f| f.max(0.0) as u64)).unwrap_or(0),
        Value::String(s) => s.parse::<u64>().or_else(|_| s.parse::<f64>().map(|f| f.max(0.0) as u64)).unwrap_or(0),
        _ => 0,
    })
}

#[derive(Debug, Deserialize, Default)]
#[serde(rename_all = "camelCase", default)]
pub struct StatsQueryParams {
    pub app_id: String,
    pub session_id: Option<String>,
    pub date_from: Option<String>,
    pub date_to: Option<String>,
    pub granularity: Option<String>,
    pub country_code: Option<String>,
    pub os_name: Option<String>,
    pub device_model: Option<String>,
    pub event_name: Option<String>,
    pub app_version: Option<String>,
    pub prop_key: Option<String>,
    pub value: Option<String>,
    pub page: Option<i64>,
    pub page_size: Option<i64>,
    pub limit: Option<i64>,
}

fn parse_dt(raw: Option<&str>, fallback: DateTime<Utc>) -> DateTime<Utc> {
    if let Some(s) = raw.map(str::trim).filter(|s| !s.is_empty()) {
        if let Ok(dt) = DateTime::parse_from_rfc3339(s) {
            return dt.with_timezone(&Utc);
        }
        if let Ok(ndt) = NaiveDateTime::parse_from_str(s, "%Y-%m-%d %H:%M:%S") {
            return Utc.from_utc_datetime(&ndt);
        }
        if let Ok(ndt) = NaiveDateTime::parse_from_str(&format!("{s} 00:00:00"), "%Y-%m-%d %H:%M:%S") {
            return Utc.from_utc_datetime(&ndt);
        }
    }
    fallback
}

fn build_where(q: &StatsQueryParams, date_from: DateTime<Utc>, date_to: DateTime<Utc>) -> String {
    let mut clauses = vec![
        format!("app_id = '{}'", escape_ch_string(&q.app_id)),
        format!("timestamp >= toDateTime('{}')", date_from.format("%Y-%m-%d %H:%M:%S")),
        format!("timestamp <= toDateTime('{}')", date_to.format("%Y-%m-%d %H:%M:%S")),
    ];
    if let Some(v) = q.country_code.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        clauses.push(format!("country_code = '{}'", escape_ch_string(v)));
    }
    if let Some(v) = q.os_name.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        clauses.push(format!("os_name = '{}'", escape_ch_string(v)));
    }
    if let Some(v) = q.device_model.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        clauses.push(format!("device_model = '{}'", escape_ch_string(v)));
    }
    if let Some(v) = q.event_name.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        clauses.push(format!("event_name = '{}'", escape_ch_string(v)));
    }
    if let Some(v) = q.app_version.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        clauses.push(format!("app_version = '{}'", escape_ch_string(v)));
    }
    if let Some(v) = q.session_id.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        clauses.push(format!("session_id = '{}'", escape_ch_string(v)));
    }
    clauses.join(" AND ")
}

async fn check_app_access(state: &AppState, user: &AuthUser, app_id: &str) -> Result<(), Response> {
    if app_id.trim().is_empty() {
        return Err((StatusCode::BAD_REQUEST, Json(serde_json::json!({ "error": "appId obrigatório" }))).into_response());
    }
    if !state.user_has_app_access(&user.0.user_id, &user.0.email, app_id).await {
        return Err(StatusCode::FORBIDDEN.into_response());
    }
    Ok(())
}

#[derive(Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct KeyMetricsRow {
    #[serde(deserialize_with = "de_f64", alias = "daily_users")]
    pub daily_users: f64,
    #[serde(deserialize_with = "de_u64", alias = "sessions")]
    pub sessions: u64,
    #[serde(deserialize_with = "de_u64", alias = "events")]
    pub events: u64,
    #[serde(deserialize_with = "de_f64", alias = "duration_seconds")]
    pub duration_seconds: f64,
}

pub async fn get_metrics(
    State(state): State<AppState>,
    user: AuthUser,
    Query(q): Query<StatsQueryParams>,
) -> Response {
    if let Err(r) = check_app_access(&state, &user, &q.app_id).await {
        return r;
    }
    let now = Utc::now();
    let date_to = parse_dt(q.date_to.as_deref(), now);
    let date_from = parse_dt(q.date_from.as_deref(), date_to - chrono::Duration::days(7));
    let where_curr = build_where(&q, date_from, date_to);

    let span = date_to - date_from;
    let prev_to = date_from - chrono::Duration::seconds(1);
    let prev_from = prev_to - span;
    let where_prev = build_where(&q, prev_from, prev_to);

    let sql_for = |w: &str| {
        format!(
            "SELECT
                uniqExact(user_id) / greatest(1, dateDiff('day', min(min_ts), max(max_ts)) + 1) AS daily_users,
                uniqExact(session_id) AS sessions,
                sum(cnt) AS events,
                if(isNaN(median(dur)), 0.0, median(dur)) AS duration_seconds
             FROM (
                SELECT user_id, session_id, count() AS cnt,
                       min(timestamp) AS min_ts,
                       max(timestamp) AS max_ts,
                       dateDiff('second', min(timestamp), max(timestamp)) AS dur
                FROM events
                WHERE {w}
                GROUP BY user_id, session_id
             )"
        )
    };

    let sql_totals = |w: &str| {
        format!(
            "SELECT
                uniqExact(if(install_id != '', install_id, session_id)) AS daily_users,
                uniqExact(session_id) AS sessions,
                count() AS events,
                0.0 AS duration_seconds
             FROM events
             WHERE {w}"
        )
    };

    let current = state.ch_query::<KeyMetricsRow>(&sql_for(&where_curr)).await
        .ok()
        .and_then(|mut v| v.pop())
        .or_else(|| None);
    let current = match current {
        Some(c) if c.events > 0 => c,
        _ => state.ch_query::<KeyMetricsRow>(&sql_totals(&where_curr)).await
            .ok()
            .and_then(|mut v| v.pop())
            .unwrap_or_default(),
    };
    let previous = state.ch_query::<KeyMetricsRow>(&sql_totals(&where_prev)).await
        .ok()
        .and_then(|mut v| v.pop())
        .unwrap_or_default();

    Json(serde_json::json!({
        "current": current,
        "previous": previous
    }))
    .into_response()
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PeriodicRow {
    pub period: String,
    #[serde(deserialize_with = "de_f64")]
    pub users: f64,
    #[serde(deserialize_with = "de_u64")]
    pub sessions: u64,
    #[serde(deserialize_with = "de_u64")]
    pub events: u64,
}

pub async fn get_periodic(
    State(state): State<AppState>,
    user: AuthUser,
    Query(q): Query<StatsQueryParams>,
) -> Response {
    if let Err(r) = check_app_access(&state, &user, &q.app_id).await {
        return r;
    }
    let now = Utc::now();
    let date_to = parse_dt(q.date_to.as_deref(), now);
    let date_from = parse_dt(q.date_from.as_deref(), date_to - chrono::Duration::days(7));
    let w = build_where(&q, date_from, date_to);

    let trunc_fn = match q.granularity.as_deref().unwrap_or("Day").to_lowercase().as_str() {
        "hour" => "toStartOfHour(timestamp)",
        "month" => "toStartOfMonth(timestamp)",
        _ => "toStartOfDay(timestamp)",
    };

    let sql = format!(
        "SELECT
            formatDateTime({trunc_fn}, '%Y-%m-%dT%H:%i:%SZ') AS period,
            uniqExact(if(install_id != '', install_id, session_id)) AS users,
            uniqExact(session_id) AS sessions,
            count() AS events
         FROM events
         WHERE {w}
         GROUP BY {trunc_fn}
         ORDER BY {trunc_fn} ASC"
    );

    let rows = state.ch_query::<PeriodicRow>(&sql).await.unwrap_or_default();
    Json(rows).into_response()
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TopNItem {
    pub name: String,
    #[serde(deserialize_with = "de_f64")]
    pub value: f64,
}

async fn run_top_n(state: &AppState, user: &AuthUser, q: &StatsQueryParams, column: &str, empty_label: &str) -> Response {
    if let Err(r) = check_app_access(state, user, &q.app_id).await {
        return r;
    }
    let now = Utc::now();
    let date_to = parse_dt(q.date_to.as_deref(), now);
    let date_from = parse_dt(q.date_from.as_deref(), date_to - chrono::Duration::days(7));
    let w = build_where(q, date_from, date_to);
    let limit = q.limit.unwrap_or(50).clamp(1, 200);

    let metric = match q.value.as_deref().unwrap_or("UniqueSessions") {
        "TotalEvents" => "count()",
        "UniqueUsers" => "uniqExact(if(install_id != '', install_id, session_id))",
        _ => "uniqExact(session_id)",
    };

    let sql = format!(
        "SELECT
            if({column} = '', '{empty_label}', {column}) AS name,
            {metric} AS value
         FROM events
         WHERE {w}
         GROUP BY name
         ORDER BY value DESC
         LIMIT {limit}"
    );
    let rows = state.ch_query::<TopNItem>(&sql).await.unwrap_or_default();
    Json(rows).into_response()
}

pub async fn top_countries(State(s): State<AppState>, u: AuthUser, Query(q): Query<StatsQueryParams>) -> Response {
    run_top_n(&s, &u, &q, "country_code", "Desconhecido").await
}
pub async fn top_regions(State(s): State<AppState>, u: AuthUser, Query(q): Query<StatsQueryParams>) -> Response {
    run_top_n(&s, &u, &q, "region_name", "Desconhecido").await
}
pub async fn top_os(State(s): State<AppState>, u: AuthUser, Query(q): Query<StatsQueryParams>) -> Response {
    run_top_n(&s, &u, &q, "os_name", "Desconhecido").await
}
pub async fn top_os_versions(State(s): State<AppState>, u: AuthUser, Query(q): Query<StatsQueryParams>) -> Response {
    run_top_n(&s, &u, &q, "concat(os_name, ' ', os_version)", "Desconhecido").await
}
pub async fn top_devices(State(s): State<AppState>, u: AuthUser, Query(q): Query<StatsQueryParams>) -> Response {
    run_top_n(&s, &u, &q, "device_model", "Desconhecido").await
}
pub async fn top_events(State(s): State<AppState>, u: AuthUser, Query(q): Query<StatsQueryParams>) -> Response {
    run_top_n(&s, &u, &q, "event_name", "(sem nome)").await
}
pub async fn top_app_versions(State(s): State<AppState>, u: AuthUser, Query(q): Query<StatsQueryParams>) -> Response {
    run_top_n(&s, &u, &q, "app_version", "Desconhecida").await
}
pub async fn top_app_build_numbers(State(s): State<AppState>, u: AuthUser, Query(q): Query<StatsQueryParams>) -> Response {
    run_top_n(&s, &u, &q, "app_build_number", "0").await
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DeviceStatsItem {
    pub name: String,
    #[serde(deserialize_with = "de_u64")]
    pub devices: u64,
    #[serde(deserialize_with = "de_u64")]
    pub sessions: u64,
    #[serde(deserialize_with = "de_u64")]
    pub events: u64,
}

pub async fn top_devices_detailed(
    State(state): State<AppState>,
    user: AuthUser,
    Query(q): Query<StatsQueryParams>,
) -> Response {
    if let Err(r) = check_app_access(&state, &user, &q.app_id).await {
        return r;
    }
    let now = Utc::now();
    let date_to = parse_dt(q.date_to.as_deref(), now);
    let date_from = parse_dt(q.date_from.as_deref(), date_to - chrono::Duration::days(7));
    let w = build_where(&q, date_from, date_to);

    let sql = format!(
        "SELECT
            if(device_model = '', 'Desconhecido', device_model) AS name,
            uniqExact(if(install_id != '', install_id, session_id)) AS devices,
            uniqExact(session_id) AS sessions,
            count() AS events
         FROM events
         WHERE {w}
         GROUP BY name
         ORDER BY devices DESC, sessions DESC
         LIMIT 50"
    );
    let rows = state.ch_query::<DeviceStatsItem>(&sql).await.unwrap_or_default();
    Json(rows).into_response()
}

pub async fn traffic_sources(
    State(state): State<AppState>,
    user: AuthUser,
    Query(q): Query<StatsQueryParams>,
) -> Response {
    if let Err(r) = check_app_access(&state, &user, &q.app_id).await {
        return r;
    }
    let now = Utc::now();
    let date_to = parse_dt(q.date_to.as_deref(), now);
    let date_from = parse_dt(q.date_from.as_deref(), date_to - chrono::Duration::days(7));
    let w = build_where(&q, date_from, date_to);

    let sql = format!(
        "SELECT
            if(JSONExtractString(string_props, 'referrer') = '', 'Direto', JSONExtractString(string_props, 'referrer')) AS name,
            uniqExact(session_id) AS value
         FROM events
         WHERE {w}
         GROUP BY name
         ORDER BY value DESC
         LIMIT 25"
    );
    let rows = state.ch_query::<TopNItem>(&sql).await.unwrap_or_default();
    Json(rows).into_response()
}

#[derive(Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct EngagementStats {
    #[serde(deserialize_with = "de_u64")]
    pub sessions: u64,
    #[serde(deserialize_with = "de_u64")]
    pub events: u64,
    #[serde(deserialize_with = "de_u64", alias = "bounced_sessions")]
    pub bounced_sessions: u64,
    #[serde(deserialize_with = "de_f64", alias = "views_per_visit")]
    pub views_per_visit: f64,
    #[serde(deserialize_with = "de_f64", alias = "bounce_rate")]
    pub bounce_rate: f64,
}

pub async fn engagement(
    State(state): State<AppState>,
    user: AuthUser,
    Query(q): Query<StatsQueryParams>,
) -> Response {
    if let Err(r) = check_app_access(&state, &user, &q.app_id).await {
        return r;
    }
    let now = Utc::now();
    let date_to = parse_dt(q.date_to.as_deref(), now);
    let date_from = parse_dt(q.date_from.as_deref(), date_to - chrono::Duration::days(7));
    let w = build_where(&q, date_from, date_to);

    let sql = format!(
        "SELECT
            count() AS sessions,
            sum(cnt) AS events,
            countIf(cnt <= 1) AS bounced_sessions,
            if(count() > 0, sum(cnt) / count(), 0) AS views_per_visit,
            if(count() > 0, (countIf(cnt <= 1) * 100.0) / count(), 0) AS bounce_rate
         FROM (
            SELECT session_id, count() AS cnt FROM events WHERE {w} GROUP BY session_id
         )"
    );
    let res = state.ch_query::<EngagementStats>(&sql).await
        .ok()
        .and_then(|mut v| v.pop())
        .unwrap_or_default();
    Json(res).into_response()
}

pub async fn top_props(
    State(state): State<AppState>,
    user: AuthUser,
    Query(q): Query<StatsQueryParams>,
) -> Response {
    if let Err(r) = check_app_access(&state, &user, &q.app_id).await {
        return r;
    }
    let now = Utc::now();
    let date_to = parse_dt(q.date_to.as_deref(), now);
    let date_from = parse_dt(q.date_from.as_deref(), date_to - chrono::Duration::days(7));
    let w = build_where(&q, date_from, date_to);

    if let Some(prop_key) = q.prop_key.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        let ek = escape_ch_string(prop_key);
        let sql = format!(
            "SELECT
                '{ek}' AS stringKey,
                JSONExtractString(string_props, '{ek}') AS stringValue,
                '' AS numericKey,
                count() AS events,
                0 AS median, 0 AS min, 0 AS max, 0 AS sum
             FROM events
             WHERE {w} AND JSONHas(string_props, '{ek}')
             GROUP BY stringValue
             ORDER BY events DESC
             LIMIT 50"
        );
        let rows = state.ch_query::<Value>(&sql).await.unwrap_or_default();
        return Json(rows).into_response();
    }

    let sql = format!(
        "SELECT
            k AS stringKey,
            JSONExtractString(string_props, k) AS stringValue,
            '' AS numericKey,
            count() AS events,
            0 AS median, 0 AS min, 0 AS max, 0 AS sum
         FROM events
         ARRAY JOIN JSONExtractKeys(string_props) AS k
         WHERE {w} AND string_props != '{{}}'
         GROUP BY k, stringValue
         HAVING stringValue != ''
         ORDER BY events DESC
         LIMIT 250"
    );
    let rows = state.ch_query::<Value>(&sql).await.unwrap_or_default();
    Json(rows).into_response()
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LiveGeoPoint {
    #[serde(alias = "country_code")]
    pub country_code: String,
    #[serde(alias = "region_name")]
    pub region_name: String,
    #[serde(deserialize_with = "de_u64")]
    pub users: u64,
    #[serde(default)]
    pub latitude: f64,
    #[serde(default)]
    pub longitude: f64,
}

pub async fn live_geo(
    State(state): State<AppState>,
    user: AuthUser,
    Query(q): Query<StatsQueryParams>,
) -> Response {
    if let Err(r) = check_app_access(&state, &user, &q.app_id).await {
        return r;
    }
    let app_id = escape_ch_string(&q.app_id);
    let sql = format!(
        "SELECT
            argMaxMerge(country_code) AS country_code,
            argMaxMerge(region_name) AS region_name,
            uniqExact(session_id) AS users
         FROM sessions_live_v1
         WHERE app_id = '{app_id}'
         GROUP BY session_id
         HAVING max(max_timestamp) >= now() - INTERVAL 15 MINUTE"
    );
    let mut rows = state.ch_query::<LiveGeoPoint>(&sql).await.unwrap_or_default();
    for r in &mut rows {
        let (lat, lng) = state.resolve_lat_lng(&r.country_code, &r.region_name);
        r.latitude = lat;
        r.longitude = lng;
    }
    Json(rows).into_response()
}

#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LiveSessionRow {
    pub id: String,
    #[serde(alias = "started_at")]
    pub started_at: String,
    #[serde(deserialize_with = "de_u64")]
    pub duration: u64,
    #[serde(deserialize_with = "de_u64", alias = "events_count")]
    pub events_count: u64,
    #[serde(alias = "app_version", default)]
    pub app_version: String,
    #[serde(alias = "country_code", default)]
    pub country_code: String,
    #[serde(alias = "region_name", default)]
    pub region_name: String,
    #[serde(alias = "os_name", default)]
    pub os_name: String,
    #[serde(alias = "os_version", default)]
    pub os_version: String,
    #[serde(alias = "device_model", default)]
    pub device_model: String,
    #[serde(default)]
    pub client_ip: Option<String>,
    #[serde(default)]
    pub dns_host: Option<String>,
    #[serde(default)]
    pub user_name: Option<String>,
    #[serde(skip_serializing, default, alias = "events_string_props")]
    pub events_string_props: Vec<String>,
}

fn enrich_session_metadata(row: &mut LiveSessionRow) {
    for raw in &row.events_string_props {
        if raw.trim().is_empty() || raw.trim() == "{}" {
            continue;
        }
        if let Ok(Value::Object(map)) = serde_json::from_str::<Value>(raw) {
            for (k, v) in map {
                if let Value::String(s) = v {
                    let val = s.trim();
                    if val.is_empty() {
                        continue;
                    }
                    let kl = k.trim().to_lowercase();
                    if matches!(kl.as_str(), "ip do cliente" | "ip" | "client_ip" | "ipv4" | "ipv6") {
                        row.client_ip = Some(val.to_string());
                    } else if matches!(kl.as_str(), "dns" | "servidor" | "host" | "hostname" | "server_url" | "url_servidor") {
                        row.dns_host = Some(val.to_string());
                    } else if matches!(kl.as_str(), "usuário" | "usuario" | "username" | "user" | "email" | "e-mail" | "user_email" | "user_id" | "login" | "conta") {
                        row.user_name = Some(val.to_string());
                    }
                }
            }
        }
    }
}

pub async fn live_sessions(
    State(state): State<AppState>,
    user: AuthUser,
    Query(q): Query<StatsQueryParams>,
) -> Response {
    if let Err(r) = check_app_access(&state, &user, &q.app_id).await {
        return r;
    }
    let app_id = escape_ch_string(&q.app_id);
    let sql = format!(
        "SELECT
            session_id AS id,
            formatDateTime(min(min_timestamp), '%Y-%m-%dT%H:%i:%SZ') AS started_at,
            max(max_timestamp) - min(min_timestamp) AS duration,
            countMerge(events_count) AS events_count,
            argMaxMerge(app_version) AS app_version,
            argMaxMerge(country_code) AS country_code,
            argMaxMerge(region_name) AS region_name,
            argMaxMerge(os_name) AS os_name,
            argMaxMerge(os_version) AS os_version,
            argMaxMerge(device_model) AS device_model,
            groupArrayMerge(events_string_props) AS events_string_props
         FROM sessions_live_v1
         WHERE app_id = '{app_id}'
         GROUP BY session_id
         HAVING max(max_timestamp) >= now() - INTERVAL 2 HOUR
         ORDER BY max(max_timestamp) DESC
         LIMIT 25"
    );
    let mut rows = match state.ch_query::<LiveSessionRow>(&sql).await {
        Ok(r) => r,
        Err(err) => {
            tracing::error!("Erro em activity_sessions ClickHouse: {}", err);
            Vec::new()
        }
    };
    for r in &mut rows {
        enrich_session_metadata(r);
    }
    Json(rows).into_response()
}

/// Paginação real de atividades sem limite de 2 horas / 12 linhas!
pub async fn activity_sessions(
    State(state): State<AppState>,
    user: AuthUser,
    Query(q): Query<StatsQueryParams>,
) -> Response {
    if let Err(r) = check_app_access(&state, &user, &q.app_id).await {
        return r;
    }
    let safe_page = q.page.unwrap_or(1).max(1);
    let safe_page_size = q.page_size.unwrap_or(25).clamp(1, 100);
    let offset = (safe_page - 1) * safe_page_size;
    let app_id = escape_ch_string(&q.app_id);

    let sql = format!(
        "SELECT
            session_id AS id,
            formatDateTime(min(min_timestamp), '%Y-%m-%dT%H:%i:%SZ') AS started_at,
            max(max_timestamp) - min(min_timestamp) AS duration,
            countMerge(events_count) AS events_count,
            argMaxMerge(app_version) AS app_version,
            argMaxMerge(country_code) AS country_code,
            argMaxMerge(region_name) AS region_name,
            argMaxMerge(os_name) AS os_name,
            argMaxMerge(os_version) AS os_version,
            argMaxMerge(device_model) AS device_model,
            groupArrayMerge(events_string_props) AS events_string_props
         FROM sessions_live_v1
         WHERE app_id = '{app_id}'
         GROUP BY session_id
         ORDER BY max(max_timestamp) DESC
         LIMIT {safe_page_size}
         OFFSET {offset}"
    );
    let mut rows = match state.ch_query::<LiveSessionRow>(&sql).await {
        Ok(r) => r,
        Err(err) => {
            tracing::error!("Erro em activity_sessions ClickHouse: {}", err);
            Vec::new()
        }
    };
    for r in &mut rows {
        enrich_session_metadata(r);
    }

    #[derive(Deserialize)]
    struct TotalRow {
        #[serde(deserialize_with = "de_u64")]
        total: u64,
    }
    let count_sql = format!(
        "SELECT uniqExact(session_id) AS total FROM sessions_live_v1 WHERE app_id = '{app_id}'"
    );
    let total = state
        .ch_query::<TotalRow>(&count_sql)
        .await
        .ok()
        .and_then(|mut v| v.pop())
        .map(|r| r.total)
        .unwrap_or(rows.len() as u64);

    let total_pages = ((total as f64) / (safe_page_size as f64)).ceil().max(1.0) as u64;

    Json(serde_json::json!({
        "items": rows,
        "total": total,
        "page": safe_page,
        "pageSize": safe_page_size,
        "totalPages": total_pages
    }))
    .into_response()
}

pub async fn live_session_details(
    State(state): State<AppState>,
    user: AuthUser,
    Query(q): Query<StatsQueryParams>,
) -> Response {
    if let Err(r) = check_app_access(&state, &user, &q.app_id).await {
        return r;
    }
    let app_id = escape_ch_string(&q.app_id);
    let sid = escape_ch_string(q.session_id.as_deref().unwrap_or(""));
    let sql = format!(
        "SELECT
            session_id AS id,
            formatDateTime(min(min_timestamp), '%Y-%m-%dT%H:%i:%SZ') AS startedAt,
            max(max_timestamp) - min(min_timestamp) AS duration,
            countMerge(events_count) AS eventsCount,
            argMaxMerge(app_version) AS appVersion,
            argMaxMerge(country_code) AS countryCode,
            argMaxMerge(region_name) AS regionName,
            argMaxMerge(os_name) AS osName,
            argMaxMerge(os_version) AS osVersion,
            groupArrayMerge(events_name) AS eventsName,
            arrayMap(t -> formatDateTime(t, '%Y-%m-%dT%H:%i:%SZ'), groupArrayMerge(events_timestamp)) AS eventsTimestamp,
            groupArrayMerge(events_string_props) AS eventsStringProps,
            groupArrayMerge(events_numeric_props) AS eventsNumericProps
         FROM sessions_live_v1
         WHERE app_id = '{app_id}' AND session_id = '{sid}'
         GROUP BY session_id
         LIMIT 1"
    );
    let row = state.ch_query::<Value>(&sql).await.ok().and_then(|mut v| v.pop());
    match row {
        Some(r) => Json(r).into_response(),
        None => StatusCode::NOT_FOUND.into_response(),
    }
}

pub async fn clear_app_errors(
    State(state): State<AppState>,
    user: AuthUser,
    Path(app_id): Path<String>,
) -> Response {
    if let Err(r) = check_app_access(&state, &user, &app_id).await {
        return r;
    }
    let aid = escape_ch_string(&app_id);
    let sql = format!("ALTER TABLE error_events DELETE WHERE app_id = '{aid}' SETTINGS mutations_sync = 1");
    match state.ch_exec(&sql).await {
        Ok(()) => Json(serde_json::json!({ "success": true })).into_response(),
        Err(err) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(serde_json::json!({ "error": err })),
        )
            .into_response(),
    }
}

pub async fn historical_sessions(
    State(state): State<AppState>,
    user: AuthUser,
    Query(q): Query<StatsQueryParams>,
) -> Response {
    if let Err(r) = check_app_access(&state, &user, &q.app_id).await {
        return r;
    }
    let now = Utc::now();
    let date_to = parse_dt(q.date_to.as_deref(), now);
    let date_from = parse_dt(q.date_from.as_deref(), date_to - chrono::Duration::days(7));
    let w = build_where(&q, date_from, date_to);

    let sql = format!(
        "SELECT
            session_id AS id,
            formatDateTime(min(timestamp), '%Y-%m-%dT%H:%i:%SZ') AS started_at,
            dateDiff('second', min(timestamp), max(timestamp)) AS duration,
            count() AS events_count,
            argMax(app_version, timestamp) AS app_version,
            argMax(country_code, timestamp) AS country_code,
            argMax(region_name, timestamp) AS region_name,
            argMax(os_name, timestamp) AS os_name,
            argMax(os_version, timestamp) AS os_version,
            argMax(device_model, timestamp) AS device_model,
            groupArray(string_props) AS events_string_props
         FROM events
         WHERE {w}
         GROUP BY session_id
         ORDER BY max(timestamp) DESC
         LIMIT 100"
    );
    let mut rows = match state.ch_query::<LiveSessionRow>(&sql).await {
        Ok(r) => r,
        Err(err) => {
            tracing::error!("Erro em activity_sessions ClickHouse: {}", err);
            Vec::new()
        }
    };
    for r in &mut rows {
        enrich_session_metadata(r);
    }
    Json(rows).into_response()
}

pub async fn get_bandwidth(
    State(state): State<AppState>,
    user: AuthUser,
    Query(q): Query<StatsQueryParams>,
) -> Response {
    if let Err(r) = check_app_access(&state, &user, &q.app_id).await {
        return r;
    }
    let rows = sqlx::query_as::<_, (chrono::DateTime<Utc>, i64, i64, i64)>(
        "SELECT bucket_hour, inbound_bytes, outbound_bytes, requests_count
         FROM app_bandwidth_hourly
         WHERE app_id = $1
         ORDER BY bucket_hour DESC
         LIMIT 168",
    )
    .bind(&q.app_id)
    .fetch_all(&state.pg)
    .await
    .unwrap_or_default();

    let items: Vec<Value> = rows
        .into_iter()
        .map(|(h, i, o, r)| {
            serde_json::json!({
                "bucketHour": h,
                "inboundBytes": i,
                "outboundBytes": o,
                "requestsCount": r
            })
        })
        .collect();
    Json(items).into_response()
}

pub async fn get_app_errors(
    State(state): State<AppState>,
    user: AuthUser,
    Path(app_id): Path<String>,
) -> Response {
    if let Err(r) = check_app_access(&state, &user, &app_id).await {
        return r;
    }
    let aid = escape_ch_string(&app_id);
    let sql = format!(
        "SELECT error_id AS errorId, formatDateTime(timestamp, '%Y-%m-%dT%H:%i:%SZ') AS timestamp,
                error_message AS errorMessage, error_type AS errorType, stack_trace AS stackTrace,
                platform, os_name AS osName, os_version AS osVersion, app_version AS appVersion,
                sdk_version AS sdkVersion, session_id AS sessionId, severity, kind
         FROM error_events
         WHERE app_id = '{aid}'
         ORDER BY timestamp DESC
         LIMIT 100"
    );
    let rows = state.ch_query::<Value>(&sql).await.unwrap_or_default();
    Json(rows).into_response()
}

pub async fn get_app_error_types(
    State(state): State<AppState>,
    user: AuthUser,
    Path(app_id): Path<String>,
) -> Response {
    if let Err(r) = check_app_access(&state, &user, &app_id).await {
        return r;
    }
    let aid = escape_ch_string(&app_id);
    let sql = format!(
        "SELECT error_type AS errorType, count() AS count,
                formatDateTime(max(timestamp), '%Y-%m-%dT%H:%i:%SZ') AS lastSeen
         FROM error_events
         WHERE app_id = '{aid}'
         GROUP BY error_type
         ORDER BY count DESC
         LIMIT 50"
    );
    let rows = state.ch_query::<Value>(&sql).await.unwrap_or_default();
    Json(rows).into_response()
}

pub async fn get_app_error_by_id(
    State(state): State<AppState>,
    user: AuthUser,
    Path((app_id, error_id)): Path<(String, String)>,
) -> Response {
    if let Err(r) = check_app_access(&state, &user, &app_id).await {
        return r;
    }
    let aid = escape_ch_string(&app_id);
    let eid = escape_ch_string(&error_id);
    let sql = format!(
        "SELECT error_id AS errorId, formatDateTime(timestamp, '%Y-%m-%dT%H:%i:%SZ') AS timestamp,
                error_message AS errorMessage, error_type AS errorType, stack_trace AS stackTrace,
                platform, os_name AS osName, os_version AS osVersion, app_version AS appVersion,
                sdk_version AS sdkVersion, session_id AS sessionId, severity, kind
         FROM error_events
         WHERE app_id = '{aid}' AND error_id = '{eid}'
         LIMIT 1"
    );
    let row = state.ch_query::<Value>(&sql).await.ok().and_then(|mut v| v.pop());
    match row {
        Some(r) => Json(r).into_response(),
        None => StatusCode::NOT_FOUND.into_response(),
    }
}
