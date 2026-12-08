use rand::RngCore;
use std::collections::HashMap;
use std::env;
use std::path::PathBuf;

#[derive(Clone, Debug)]
pub struct AppConfig {
    pub port: u16,
    pub base_url: String,
    pub database_url: String,
    pub clickhouse_url: String,
    pub clickhouse_user: String,
    pub clickhouse_password: String,
    pub clickhouse_database: String,
    pub auth_secret: Vec<u8>,
    pub region: String,
    pub etc_dir: PathBuf,
    pub static_dir: PathBuf,
    pub events_retention_days: i64,
}

impl AppConfig {
    pub fn from_env() -> Self {
        let port = env::var("PORT")
            .ok()
            .and_then(|v| v.parse::<u16>().ok())
            .unwrap_or(8080);

        let base_url = env::var("BASE_URL")
            .unwrap_or_else(|_| format!("http://localhost:{port}"))
            .trim_end_matches('/')
            .to_string();

        let raw_db = env::var("DATABASE_URL")
            .or_else(|_| env::var("ConnectionStrings__postgresdb"))
            .unwrap_or_else(|_| "postgres://localhost:5432/aptabase".to_string());
        let database_url = normalize_postgres_url(&raw_db);

        let raw_ch = env::var("CLICKHOUSE_URL")
            .or_else(|_| env::var("ConnectionStrings__clickhousedb"))
            .unwrap_or_else(|_| "http://localhost:8123".to_string());
        let (clickhouse_url, clickhouse_user, clickhouse_password, clickhouse_database) =
            parse_clickhouse_config(&raw_ch);

        let auth_secret = match env::var("AUTH_SECRET") {
            Ok(s) if s.trim().len() >= 16 => s.trim().as_bytes().to_vec(),
            _ => {
                tracing::warn!(
                    "[AUTH WARN] AUTH_SECRET ausente ou curto (<16 chars); usando chave aleatória em memória para esta instância."
                );
                let mut key = vec![0u8; 32];
                rand::thread_rng().fill_bytes(&mut key);
                key
            }
        };

        let region = env::var("REGION")
            .unwrap_or_else(|_| "SH".to_string())
            .trim()
            .to_uppercase();
        let region = if region.is_empty() { "SH".to_string() } else { region };

        let etc_dir = if PathBuf::from("./etc").exists() {
            PathBuf::from("./etc")
        } else if PathBuf::from("../etc").exists() {
            PathBuf::from("../etc")
        } else {
            PathBuf::from("/app/etc")
        };

        let static_dir = env::var("STATIC_DIR")
            .map(PathBuf::from)
            .unwrap_or_else(|_| {
                if PathBuf::from("./wwwroot").exists() {
                    PathBuf::from("./wwwroot")
                } else if PathBuf::from("./frontend_vue/dist").exists() {
                    PathBuf::from("./frontend_vue/dist")
                } else {
                    PathBuf::from("../frontend_vue/dist")
                }
            });

        let events_retention_days = env::var("EVENTS_RETENTION_DAYS")
            .ok()
            .and_then(|v| v.parse::<i64>().ok())
            .filter(|&v| v > 0)
            .unwrap_or(90);

        Self {
            port,
            base_url,
            database_url,
            clickhouse_url,
            clickhouse_user,
            clickhouse_password,
            clickhouse_database,
            auth_secret,
            region,
            etc_dir,
            static_dir,
            events_retention_days,
        }
    }
}

/// Converte connection string estilo .NET (`Server=...;Port=...;User Id=...;Password=...;Database=...`)
/// em URI PostgreSQL padrão para o SQLx.
pub fn normalize_postgres_url(raw: &str) -> String {
    let trimmed = raw.trim();
    for scheme in ["postgres://", "postgresql://"] {
        if let Some(rest) = trimmed.strip_prefix(scheme) {
            if let Some((userinfo, host_and_db)) = rest.rsplit_once('@') {
                if let Some((user, pass)) = userinfo.split_once(':') {
                    let dec_user = urlencoding::decode(user).unwrap_or_else(|_| user.into());
                    let dec_pass = urlencoding::decode(pass).unwrap_or_else(|_| pass.into());
                    return format!(
                        "postgres://{}:{}@{}",
                        urlencoding::encode(&dec_user),
                        urlencoding::encode(&dec_pass),
                        host_and_db
                    );
                }
            }
            return trimmed.to_string();
        }
    }

    let kv = parse_semicolon_kv(trimmed);
    let host = kv.get("server").or_else(|| kv.get("host")).map(String::as_str).unwrap_or("localhost");
    let port = kv.get("port").map(String::as_str).unwrap_or("5432");
    let user = kv.get("user id").or_else(|| kv.get("username")).or_else(|| kv.get("user")).map(String::as_str).unwrap_or("postgres");
    let pass = kv.get("password").or_else(|| kv.get("pwd")).map(String::as_str).unwrap_or("");
    let db = kv.get("database").or_else(|| kv.get("db")).map(String::as_str).unwrap_or("aptabase");

    format!(
        "postgres://{}:{}@{}:{}/{}",
        urlencoding::encode(user),
        urlencoding::encode(pass),
        host,
        port,
        urlencoding::encode(db)
    )
}

/// Converte connection string estilo .NET do ClickHouse (`Host=...;Port=8123;Username=...;Password=...`)
/// ou URL HTTP em (base_url, user, password, database).
pub fn parse_clickhouse_config(raw: &str) -> (String, String, String, String) {
    let trimmed = raw.trim();
    if trimmed.starts_with("http://") || trimmed.starts_with("https://") {
        let user = env::var("CLICKHOUSE_USER").unwrap_or_else(|_| "aptabase_events".to_string());
        let pass = env::var("CLICKHOUSE_PASSWORD").unwrap_or_default();
        let db = env::var("CLICKHOUSE_DB").unwrap_or_else(|_| {
            if user == "aptabase_events" {
                "aptabase_events".to_string()
            } else {
                "default".to_string()
            }
        });
        return (trimmed.trim_end_matches('/').to_string(), user, pass, db);
    }

    let kv = parse_semicolon_kv(trimmed);
    let protocol = kv.get("protocol").map(String::as_str).unwrap_or("http");
    let host = kv.get("host").or_else(|| kv.get("server")).map(String::as_str).unwrap_or("localhost");
    let port = kv.get("port").map(String::as_str).unwrap_or("8123");
    let user = kv
        .get("username")
        .or_else(|| kv.get("user id"))
        .or_else(|| kv.get("user"))
        .cloned()
        .unwrap_or_else(|| env::var("CLICKHOUSE_USER").unwrap_or_else(|_| "aptabase".to_string()));
    let pass = kv
        .get("password")
        .cloned()
        .unwrap_or_else(|| env::var("CLICKHOUSE_PASSWORD").unwrap_or_default());
    let db = kv
        .get("database")
        .cloned()
        .unwrap_or_else(|| "default".to_string());

    (format!("{protocol}://{host}:{port}"), user, pass, db)
}

fn parse_semicolon_kv(input: &str) -> HashMap<String, String> {
    let mut map = HashMap::new();
    for part in input.split(';') {
        let part = part.trim();
        if part.is_empty() {
            continue;
        }
        if let Some((k, v)) = part.split_once('=') {
            map.insert(k.trim().to_lowercase(), v.trim().to_string());
        }
    }
    map
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_normalize_postgres_url_from_env_shape() {
        let raw = "Server=db.example.internal;Port=5432;User Id=u_app;Database=aptabase";
        assert_eq!(
            normalize_postgres_url(raw),
            "postgres://u_app:@db.example.internal:5432/aptabase"
        );
    }

    #[test]
    fn test_parse_clickhouse_https() {
        let raw = "https://click.example.internal";
        let (url, _, _, _) = parse_clickhouse_config(raw);
        assert_eq!(url, "https://click.example.internal");
    }
}
