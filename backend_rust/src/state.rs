use crate::config::AppConfig;
use base64::{engine::general_purpose::STANDARD as B64, Engine as _};
use chrono::{DateTime, Utc};
use maxminddb::geoip2::City;
use moka::future::Cache;
use reqwest::Client;
use serde::de::DeserializeOwned;
use serde::{Deserialize, Serialize};
use sqlx::PgPool;
use std::collections::HashMap;
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::mpsc;

#[derive(Clone, Debug, Serialize, Deserialize)]
pub struct GeoLocation {
    pub country_code: String,
    pub region_name: String,
    pub city: String,
    pub isp_name: String,
    pub asn: String,
}

impl Default for GeoLocation {
    fn default() -> Self {
        Self {
            country_code: String::new(),
            region_name: String::new(),
            city: String::new(),
            isp_name: String::new(),
            asn: String::new(),
        }
    }
}

#[derive(Clone, Debug, Serialize)]
pub struct ClickHouseEventRow {
    pub app_id: String,
    pub timestamp: String,
    pub event_name: String,
    pub user_id: String,
    pub session_id: String,
    pub os_name: String,
    pub os_version: String,
    pub device_model: String,
    pub install_id: String,
    pub locale: String,
    pub app_version: String,
    pub app_build_number: String,
    pub engine_name: String,
    pub engine_version: String,
    pub sdk_version: String,
    pub country_code: String,
    pub region_name: String,
    pub city: String,
    pub string_props: String,
    pub numeric_props: String,
    pub ttl: String,
}

#[derive(Clone, Debug, Serialize)]
pub struct ClickHouseErrorRow {
    pub error_id: String,
    pub app_id: String,
    pub timestamp: String,
    pub error_message: String,
    pub error_type: String,
    pub stack_trace: String,
    pub platform: String,
    pub os_name: String,
    pub os_version: String,
    pub app_version: String,
    pub sdk_version: String,
    pub session_id: String,
    pub severity: String,
    pub kind: String,
    pub ttl: String,
}

#[derive(Clone, Debug)]
pub struct CachedAppInfo {
    pub id: String,
    pub has_events: bool,
    #[allow(dead_code)]
    pub error_quota: i32,
    #[allow(dead_code)]
    pub error_count: i32,
}

#[derive(Clone, Debug)]
pub struct BandwidthSample {
    pub app_id: String,
    pub inbound: i64,
    pub outbound: i64,
}

#[derive(Clone)]
pub struct AppState {
    pub config: Arc<AppConfig>,
    pub pg: PgPool,
    pub http: Client,
    pub geoip: Option<Arc<maxminddb::Reader<Vec<u8>>>>,
    pub coordinates: Arc<HashMap<String, (f64, f64)>>,
    pub app_key_cache: Cache<String, Option<CachedAppInfo>>,
    pub geo_cache: Cache<String, GeoLocation>,
    #[allow(dead_code)]
    pub stats_cache: Cache<String, serde_json::Value>,
    pub event_tx: mpsc::Sender<ClickHouseEventRow>,
    pub error_tx: mpsc::Sender<ClickHouseErrorRow>,
    pub bandwidth_tx: mpsc::Sender<BandwidthSample>,
    #[allow(dead_code)]
    pub started_at: DateTime<Utc>,
}

#[derive(Deserialize)]
struct ClickHouseJsonResponse<T> {
    data: Vec<T>,
}

impl AppState {
    pub fn load_geoip(etc_dir: &std::path::Path) -> Option<Arc<maxminddb::Reader<Vec<u8>>>> {
        let path = etc_dir.join("geoip").join("GeoLite2-City.mmdb");
        match maxminddb::Reader::open_readfile(&path) {
            Ok(reader) => {
                tracing::info!("GeoIP MMDB carregado de {:?}", path);
                Some(Arc::new(reader))
            }
            Err(err) => {
                tracing::warn!("GeoIP MMDB indisponível em {:?}: {}", path, err);
                None
            }
        }
    }

    pub fn load_coordinates(etc_dir: &std::path::Path) -> Arc<HashMap<String, (f64, f64)>> {
        #[derive(serde::Deserialize)]
        struct LatLng {
            lat: f64,
            lng: f64,
        }
        let path = etc_dir.join("geoip").join("coordinates.json");
        let Ok(raw) = std::fs::read_to_string(&path) else {
            return Arc::new(HashMap::new());
        };
        let parsed: HashMap<String, HashMap<String, LatLng>> = match serde_json::from_str(&raw) {
            Ok(p) => p,
            Err(err) => {
                tracing::error!("Falha ao parsear coordinates.json: {}", err);
                return Arc::new(HashMap::new());
            }
        };
        let mut out = HashMap::new();
        for (cc, regions) in parsed {
            for (region, coords) in regions {
                out.entry(cc.clone()).or_insert((coords.lat, coords.lng));
                if !region.is_empty() {
                    out.insert(format!("{cc}|{region}"), (coords.lat, coords.lng));
                }
            }
        }
        tracing::info!("Coordenadas GeoIP carregadas: {} entradas", out.len());
        Arc::new(out)
    }

    pub fn resolve_lat_lng(&self, country_code: &str, region_name: &str) -> (f64, f64) {
        let key1 = format!("{country_code}|{region_name}");
        if let Some(&coords) = self.coordinates.get(&key1) {
            return coords;
        }
        if let Some(&coords) = self.coordinates.get(country_code) {
            return coords;
        }
        (0.0, 0.0)
    }

    pub fn lookup_geo_local(&self, ip_str: &str) -> GeoLocation {
        let Some(reader) = &self.geoip else {
            return GeoLocation::default();
        };
        let Ok(ip) = ip_str.parse::<std::net::IpAddr>() else {
            return GeoLocation::default();
        };
        let Ok(city) = reader.lookup::<City>(ip) else {
            return GeoLocation::default();
        };

        let country_code = city
            .country
            .as_ref()
            .and_then(|c| c.iso_code)
            .unwrap_or("")
            .to_uppercase();
        let city_name = city
            .city
            .as_ref()
            .and_then(|c| c.names.as_ref())
            .and_then(|m| m.get("pt-BR").or_else(|| m.get("en")))
            .copied()
            .unwrap_or("")
            .to_string();
        let state_name = city
            .subdivisions
            .as_ref()
            .and_then(|s| s.last())
            .and_then(|sub| sub.names.as_ref())
            .and_then(|m| m.get("pt-BR").or_else(|| m.get("en")))
            .copied()
            .unwrap_or("")
            .to_string();

        let mut parts = Vec::new();
        if !city_name.is_empty() {
            parts.push(city_name.clone());
        }
        if !state_name.is_empty() {
            parts.push(state_name);
        }

        GeoLocation {
            country_code,
            region_name: parts.join(" · "),
            city: city_name,
            isp_name: String::new(),
            asn: String::new(),
        }
    }

    pub fn clickhouse_auth_header(&self) -> Option<String> {
        if self.config.clickhouse_user.is_empty() {
            return None;
        }
        let creds = format!(
            "{}:{}",
            self.config.clickhouse_user, self.config.clickhouse_password
        );
        Some(format!("Basic {}", B64.encode(creds.as_bytes())))
    }

    /// Executa uma query SELECT no ClickHouse com `FORMAT JSON` e desserializa `data`.
    pub async fn ch_query<T: DeserializeOwned>(&self, sql: &str) -> Result<Vec<T>, String> {
        let full_sql = format!("{}\nFORMAT JSON", sql.trim().trim_end_matches(';'));
        let url = format!(
            "{}/?database={}",
            self.config.clickhouse_url,
            urlencoding::encode(&self.config.clickhouse_database)
        );
        let mut req = self.http.post(&url).body(full_sql);
        if let Some(auth) = self.clickhouse_auth_header() {
            req = req.header("Authorization", auth);
        }
        let resp = req
            .timeout(Duration::from_secs(15))
            .send()
            .await
            .map_err(|e| format!("ClickHouse request error: {e}"))?;

        let status = resp.status();
        let text = resp
            .text()
            .await
            .map_err(|e| format!("ClickHouse body error: {e}"))?;

        if !status.is_success() {
            return Err(format!("ClickHouse status {status}: {text}"));
        }

        let parsed: ClickHouseJsonResponse<T> = serde_json::from_str(&text)
            .map_err(|e| format!("ClickHouse JSON parse error: {e} | body: {}", &text[..text.len().min(300)]))?;
        Ok(parsed.data)
    }

    /// Executa um comando DDL/DML no ClickHouse (ex: ALTER TABLE ... DELETE).
    pub async fn ch_exec(&self, sql: &str) -> Result<(), String> {
        let url = format!(
            "{}/?database={}",
            self.config.clickhouse_url,
            urlencoding::encode(&self.config.clickhouse_database)
        );
        let mut req = self.http.post(&url).body(sql.trim().to_string());
        if let Some(auth) = self.clickhouse_auth_header() {
            req = req.header("Authorization", auth);
        }
        let resp = req
            .timeout(Duration::from_secs(30))
            .send()
            .await
            .map_err(|e| format!("ClickHouse exec error: {e}"))?;
        let status = resp.status();
        if !status.is_success() {
            let text = resp.text().await.unwrap_or_default();
            return Err(format!("ClickHouse status {status}: {text}"));
        }
        Ok(())
    }

    /// Insere linhas no ClickHouse via `INSERT INTO <table> FORMAT JSONEachRow`.
    pub async fn ch_insert_json_rows<T: Serialize>(
        &self,
        table: &str,
        rows: &[T],
    ) -> Result<(), String> {
        if rows.is_empty() {
            return Ok(());
        }
        let mut payload = String::with_capacity(rows.len() * 256);
        for row in rows {
            let line = serde_json::to_string(row).map_err(|e| e.to_string())?;
            payload.push_str(&line);
            payload.push('\n');
        }

        let query = format!("INSERT INTO {table} FORMAT JSONEachRow");
        let url = format!(
            "{}/?database={}&query={}",
            self.config.clickhouse_url,
            urlencoding::encode(&self.config.clickhouse_database),
            urlencoding::encode(&query)
        );

        let mut req = self.http.post(&url).body(payload);
        if let Some(auth) = self.clickhouse_auth_header() {
            req = req.header("Authorization", auth);
        }
        let resp = req
            .timeout(Duration::from_secs(15))
            .send()
            .await
            .map_err(|e| format!("ClickHouse insert error: {e}"))?;

        let status = resp.status();
        if !status.is_success() {
            let text = resp.text().await.unwrap_or_default();
            return Err(format!("ClickHouse insert failed {status}: {text}"));
        }
        Ok(())
    }

    pub async fn ch_stream_csv(&self, sql: &str) -> Result<String, String> {
        let full_sql = format!("{}\nFORMAT CSVWithNames", sql.trim().trim_end_matches(';'));
        let url = format!(
            "{}/?database={}",
            self.config.clickhouse_url,
            urlencoding::encode(&self.config.clickhouse_database)
        );
        let mut req = self.http.post(&url).body(full_sql);
        if let Some(auth) = self.clickhouse_auth_header() {
            req = req.header("Authorization", auth);
        }
        let resp = req
            .timeout(Duration::from_secs(30))
            .send()
            .await
            .map_err(|e| format!("ClickHouse CSV error: {e}"))?;
        let status = resp.status();
        let text = resp.text().await.unwrap_or_default();
        if !status.is_success() {
            return Err(format!("ClickHouse CSV status {status}: {text}"));
        }
        Ok(text)
    }

    pub async fn resolve_app_by_key(&self, app_key: &str) -> Option<CachedAppInfo> {
        let key = app_key.trim().to_uppercase();
        if key.is_empty() {
            return None;
        }
        if let Some(cached) = self.app_key_cache.get(&key).await {
            return cached;
        }

        let row = sqlx::query_as::<_, (String, bool, i32, i32)>(
            "SELECT id, has_events, COALESCE(error_quota, 10000), COALESCE(error_count, 0)
             FROM apps
             WHERE app_key = $1 AND deleted_at IS NULL
             LIMIT 1",
        )
        .bind(&key)
        .fetch_optional(&self.pg)
        .await
        .ok()
        .flatten();

        let info = row.map(|(id, has_events, error_quota, error_count)| CachedAppInfo {
            id,
            has_events,
            error_quota,
            error_count,
        });
        self.app_key_cache.insert(key, info.clone()).await;
        info
    }

    pub async fn user_has_app_access(&self, user_id: &str, user_email: &str, app_id: &str) -> bool {
        let exists = sqlx::query_scalar::<_, bool>(
            "SELECT EXISTS(
                SELECT 1
                FROM apps a
                LEFT JOIN app_shares s ON s.app_id = a.id
                WHERE a.id = $1
                  AND a.deleted_at IS NULL
                  AND (a.owner_id = $2 OR LOWER(s.email) = LOWER($3))
            )",
        )
        .bind(app_id)
        .bind(user_id)
        .bind(user_email)
        .fetch_one(&self.pg)
        .await
        .unwrap_or(false);
        exists
    }
}

pub fn escape_ch_string(s: &str) -> String {
    s.replace('\\', "\\\\").replace('\'', "\\'")
}
