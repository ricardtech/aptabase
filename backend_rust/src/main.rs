mod apps;
mod auth;
mod config;
mod features;
mod ingestion;
mod stats;
mod state;

use crate::config::AppConfig;
use crate::state::{AppState, BandwidthSample, ClickHouseErrorRow, ClickHouseEventRow};
use axum::http::Method;
use axum::routing::{get, post, put};
use axum::{Json, Router};
use chrono::Utc;
use moka::future::Cache;
use reqwest::Client;
use sqlx::postgres::PgPoolOptions;
use std::collections::HashMap;
use std::net::SocketAddr;
use std::sync::Arc;
use std::time::Duration;
use tokio::sync::mpsc;
use tower_http::compression::CompressionLayer;
use tower_http::cors::{Any, CorsLayer};
use tower_http::services::{ServeDir, ServeFile};

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "aptabase_backend=info,tower_http=warn".into()),
        )
        .init();

    let config = Arc::new(AppConfig::from_env());

    let pg = PgPoolOptions::new()
        .max_connections(25)
        .min_connections(2)
        .acquire_timeout(Duration::from_secs(10))
        .connect_lazy(&config.database_url)
        .expect("Falha ao configurar pool PostgreSQL");

    // Garante coluna opcional `category` para classificação explícita (Android / Web / Servidor)
    {
        let pg_init = pg.clone();
        tokio::spawn(async move {
            let _ = sqlx::query("ALTER TABLE apps ADD COLUMN IF NOT EXISTS category VARCHAR(20)")
                .execute(&pg_init)
                .await;
        });
    }

    let http = Client::builder()
        .pool_max_idle_per_host(16)
        .timeout(Duration::from_secs(15))
        .build()
        .expect("Falha ao criar cliente HTTP");

    let geoip = AppState::load_geoip(&config.etc_dir);
    let coordinates = AppState::load_coordinates(&config.etc_dir);

    let (event_tx, event_rx) = mpsc::channel::<ClickHouseEventRow>(8192);
    let (error_tx, error_rx) = mpsc::channel::<ClickHouseErrorRow>(2048);
    let (bandwidth_tx, bandwidth_rx) = mpsc::channel::<BandwidthSample>(4096);

    let state = AppState {
        config: config.clone(),
        pg,
        http,
        geoip,
        coordinates,
        app_key_cache: Cache::builder()
            .max_capacity(2000)
            .time_to_live(Duration::from_secs(120))
            .build(),
        geo_cache: Cache::builder()
            .max_capacity(20_000)
            .time_to_live(Duration::from_secs(3600))
            .build(),
        stats_cache: Cache::builder()
            .max_capacity(1000)
            .time_to_live(Duration::from_secs(30))
            .build(),
        event_tx,
        error_tx,
        bandwidth_tx,
        started_at: Utc::now(),
    };

    spawn_event_writer(state.clone(), event_rx);
    spawn_error_writer(state.clone(), error_rx);
    spawn_bandwidth_writer(state.clone(), bandwidth_rx);
    spawn_monitor_runner(state.clone());

    let cors_ingest = CorsLayer::new()
        .allow_origin(Any)
        .allow_methods([Method::POST, Method::GET, Method::OPTIONS])
        .allow_headers(Any);

    let ingest_routes = Router::new()
        .route("/api/v0/event", post(ingestion::ingest_single))
        .route("/api/v0/events", post(ingestion::ingest_batch))
        .route("/api/v0/error", post(ingestion::ingest_error))
        .route("/api/v0/feature-flags", get(features::sdk_list_flags))
        .route("/api/v0/feature-flags/:featureFlagKey", get(features::sdk_get_flag))
        .layer(cors_ingest);

    let static_dir = &config.static_dir;
    let index_file = static_dir.join("index.html");
    let spa_service = ServeDir::new(static_dir).not_found_service(ServeFile::new(index_file));

    let app = Router::new()
        .route("/health", get(health))
        .route("/api/version", get(features::get_version))
        // Auth
        .route("/api/_auth/login", post(auth::signin))
        .route("/api/_auth/signin", post(auth::signin))
        .route("/api/_auth/register", post(auth::register))
        .route("/api/_auth/me", get(auth::me))
        .route("/api/_auth/providers", get(auth::providers))
        .route("/api/_auth/password/change", post(auth::change_password))
        .route("/api/_auth/account/delete", post(auth::delete_account))
        .route("/api/_auth/signout", post(auth::signout))
        // Apps & Shares & Requests & Blobs
        .route("/api/_apps", get(apps::list_apps).post(apps::create_app))
        .route(
            "/api/_apps/:appId",
            get(apps::get_app_by_id)
                .put(apps::update_app)
                .delete(apps::delete_app),
        )
        .route("/api/_apps/:appId/shares", get(apps::list_shares))
        .route("/api/_apps/:appId/shares/info", get(apps::get_shares_info))
        .route(
            "/api/_apps/:appId/shares/:email",
            put(apps::add_share).delete(apps::remove_share),
        )
        .route(
            "/api/_apps/:appId/requests",
            get(apps::list_app_requests)
                .post(apps::create_app_request)
                .delete(apps::delete_app_requests),
        )
        .route("/api/_app-requests", get(apps::list_incoming_requests))
        .route(
            "/api/_apps/:appId/requests/accept",
            post(apps::accept_app_request),
        )
        .route(
            "/api/_apps/:appId/requests/reject",
            post(apps::reject_app_request),
        )
        .route("/uploads/*path", get(apps::get_upload_blob))
        // Stats & Errors
        .route("/api/_stats/metrics", get(stats::get_metrics))
        .route("/api/_stats/periodic", get(stats::get_periodic))
        .route("/api/_stats/top-countries", get(stats::top_countries))
        .route("/api/_stats/top-regions", get(stats::top_regions))
        .route("/api/_stats/top-operatingsystems", get(stats::top_os))
        .route("/api/_stats/top-osversions", get(stats::top_os_versions))
        .route("/api/_stats/top-devices", get(stats::top_devices))
        .route(
            "/api/_stats/top-devices-detailed",
            get(stats::top_devices_detailed),
        )
        .route("/api/_stats/top-events", get(stats::top_events))
        .route("/api/_stats/top-appversions", get(stats::top_app_versions))
        .route(
            "/api/_stats/top-appbuildnumbers",
            get(stats::top_app_build_numbers),
        )
        .route("/api/_stats/top-props", get(stats::top_props))
        .route("/api/_stats/traffic-sources", get(stats::traffic_sources))
        .route("/api/_stats/engagement", get(stats::engagement))
        .route("/api/_stats/live-geo", get(stats::live_geo))
        .route("/api/_stats/live-sessions", get(stats::live_sessions))
        .route(
            "/api/_stats/activity-sessions",
            get(stats::activity_sessions),
        )
        .route(
            "/api/_stats/live-session-details",
            get(stats::live_session_details),
        )
        .route(
            "/api/_stats/historical-sessions",
            get(stats::historical_sessions),
        )
        .route("/api/_stats/bandwidth", get(stats::get_bandwidth))
        .route("/api/v0/apps/:appId/errors", get(stats::get_app_errors).delete(stats::clear_app_errors))
        .route(
            "/api/v0/apps/:appId/errors/types",
            get(stats::get_app_error_types),
        )
        .route(
            "/api/v0/apps/:appId/errors/:errorId",
            get(stats::get_app_error_by_id),
        )
        // Feature Flags, Alerts, Monitors, Export
        .route(
            "/api/_flags/:id",
            get(features::list_flags)
                .put(features::update_flag)
                .delete(features::delete_flag),
        )
        .route("/api/_flags", post(features::create_flag))
        .route(
            "/api/apps/:appId/alerts",
            get(features::get_app_alerts).put(features::put_app_alerts),
        )
        .route(
            "/api/apps/:appId/alerts/test-telegram",
            post(features::test_telegram_alert),
        )
        .route(
            "/api/apps/:appId/alerts/test-whatsgo",
            post(features::test_whatsgo_alert),
        )
        .route(
            "/api/alerts/global",
            get(features::get_global_alerts).put(features::put_global_alerts),
        )
        .route(
            "/api/alerts/global/test-telegram",
            post(features::test_telegram_alert),
        )
        .route(
            "/api/alerts/global/test-whatsgo",
            post(features::test_whatsgo_alert),
        )
        .route(
            "/api/monitors",
            get(features::list_monitors).post(features::create_monitor),
        )
        .route(
            "/api/monitors/:id",
            put(features::update_monitor).delete(features::delete_monitor),
        )
        .route("/api/monitors/:id/history", get(features::monitor_history))
        .route("/api/monitors/databases", get(features::databases_health))
        .route("/api/_export/usage", get(features::export_usage))
        .route("/api/_export/download", get(features::export_download))
        .route(
            "/api/apps/:appId/export/s3",
            get(features::get_s3_export).put(features::put_s3_export),
        )
        .route("/api/apps/:appId/export/s3/test", post(features::test_or_sync_s3))
        .route("/api/apps/:appId/export/s3/sync", post(features::test_or_sync_s3))
        .merge(ingest_routes)
        .fallback_service(spa_service)
        .layer(CompressionLayer::new())
        .with_state(state);

    let addr = SocketAddr::from(([0, 0, 0, 0], config.port));
    tracing::info!("🚀 Aptabase Rust Backend ouvindo em http://{}", addr);

    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("Falha ao abrir porta TCP");

    axum::serve(listener, app)
        .with_graceful_shutdown(shutdown_signal())
        .await
        .expect("Erro no servidor HTTP");
}

async fn health() -> Json<serde_json::Value> {
    Json(serde_json::json!({ "status": "ok", "engine": "rust-axum" }))
}

async fn shutdown_signal() {
    let ctrl_c = async {
        let _ = tokio::signal::ctrl_c().await;
    };
    #[cfg(unix)]
    let terminate = async {
        if let Ok(mut sig) =
            tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
        {
            sig.recv().await;
        }
    };
    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();
    tokio::select! {
        _ = ctrl_c => {},
        _ = terminate => {},
    }
    tracing::info!("Sinal de encerramento recebido; finalizando graciosamente.");
}

fn spawn_event_writer(state: AppState, mut rx: mpsc::Receiver<ClickHouseEventRow>) {
    tokio::spawn(async move {
        let mut buf: Vec<ClickHouseEventRow> = Vec::with_capacity(500);
        let mut ticker = tokio::time::interval(Duration::from_secs(1));
        loop {
            tokio::select! {
                maybe_row = rx.recv() => {
                    match maybe_row {
                        Some(row) => {
                            buf.push(row);
                            if buf.len() >= 500 {
                                let batch = std::mem::take(&mut buf);
                                if let Err(e) = state.ch_insert_json_rows("events", &batch).await {
                                    tracing::error!("Erro ao gravar lote de eventos: {}", e);
                                }
                            }
                        }
                        None => break,
                    }
                }
                _ = ticker.tick() => {
                    if !buf.is_empty() {
                        let batch = std::mem::take(&mut buf);
                        if let Err(e) = state.ch_insert_json_rows("events", &batch).await {
                            tracing::error!("Erro ao gravar lote de eventos: {}", e);
                        }
                    }
                }
            }
        }
    });
}

fn spawn_error_writer(state: AppState, mut rx: mpsc::Receiver<ClickHouseErrorRow>) {
    tokio::spawn(async move {
        let mut buf: Vec<ClickHouseErrorRow> = Vec::with_capacity(100);
        let mut ticker = tokio::time::interval(Duration::from_secs(2));
        loop {
            tokio::select! {
                maybe_row = rx.recv() => {
                    match maybe_row {
                        Some(row) => {
                            buf.push(row);
                            if buf.len() >= 100 {
                                let batch = std::mem::take(&mut buf);
                                if let Err(e) = state.ch_insert_json_rows("error_events", &batch).await {
                                    tracing::error!("Erro ao gravar lote de erros: {}", e);
                                }
                            }
                        }
                        None => break,
                    }
                }
                _ = ticker.tick() => {
                    if !buf.is_empty() {
                        let batch = std::mem::take(&mut buf);
                        if let Err(e) = state.ch_insert_json_rows("error_events", &batch).await {
                            tracing::error!("Erro ao gravar lote de erros: {}", e);
                        }
                    }
                }
            }
        }
    });
}

fn spawn_bandwidth_writer(state: AppState, mut rx: mpsc::Receiver<BandwidthSample>) {
    tokio::spawn(async move {
        let mut acc: HashMap<String, (i64, i64, i64)> = HashMap::new();
        let mut ticker = tokio::time::interval(Duration::from_secs(30));
        loop {
            tokio::select! {
                maybe_sample = rx.recv() => {
                    match maybe_sample {
                        Some(s) => {
                            let entry = acc.entry(s.app_id).or_insert((0, 0, 0));
                            entry.0 += s.inbound;
                            entry.1 += s.outbound;
                            entry.2 += 1;
                        }
                        None => break,
                    }
                }
                _ = ticker.tick() => {
                    if acc.is_empty() {
                        continue;
                    }
                    let snapshot = std::mem::take(&mut acc);
                    for (app_id, (in_b, out_b, reqs)) in snapshot {
                        let _ = sqlx::query(
                            "INSERT INTO app_bandwidth_hourly (app_id, bucket_hour, inbound_bytes, outbound_bytes, requests_count)
                             VALUES ($1, date_trunc('hour', NOW()), $2, $3, $4)
                             ON CONFLICT (app_id, bucket_hour) DO UPDATE SET
                                inbound_bytes = app_bandwidth_hourly.inbound_bytes + EXCLUDED.inbound_bytes,
                                outbound_bytes = app_bandwidth_hourly.outbound_bytes + EXCLUDED.outbound_bytes,
                                requests_count = app_bandwidth_hourly.requests_count + EXCLUDED.requests_count",
                        )
                        .bind(&app_id)
                        .bind(in_b)
                        .bind(out_b)
                        .bind(reqs)
                        .execute(&state.pg)
                        .await;
                    }
                }
            }
        }
    });
}

fn spawn_monitor_runner(state: AppState) {
    tokio::spawn(async move {
        let mut ticker = tokio::time::interval(Duration::from_secs(30));
        loop {
            ticker.tick().await;
            let monitors = sqlx::query_as::<_, (i64, String, String, String, i32)>(
                "SELECT id, name, kind, target, COALESCE(interval_seconds, 300)
                 FROM monitors
                 WHERE enabled = true
                   AND (last_checked_at IS NULL OR last_checked_at < NOW() - make_interval(secs => COALESCE(interval_seconds, 300)))",
            )
            .fetch_all(&state.pg)
            .await
            .unwrap_or_default();

            for (id, _name, kind, target, _interval) in monitors {
                if kind != "http" {
                    continue;
                }
                let (status, detail) = match state.http.get(&target).timeout(Duration::from_secs(10)).send().await {
                    Ok(resp) if resp.status().is_success() => ("ok".to_string(), Some(format!("HTTP {}", resp.status().as_u16()))),
                    Ok(resp) => ("falha".to_string(), Some(format!("HTTP {}", resp.status().as_u16()))),
                    Err(err) => ("falha".to_string(), Some(err.to_string())),
                };
                let last_err = if status == "falha" { detail.clone() } else { None };
                let _ = sqlx::query(
                    "UPDATE monitors SET last_status = $1, last_checked_at = NOW(), last_error = $2, updated_at = NOW() WHERE id = $3",
                )
                .bind(&status)
                .bind(&last_err)
                .bind(id)
                .execute(&state.pg)
                .await;
                let _ = sqlx::query(
                    "INSERT INTO monitor_history (monitor_id, status, detail) VALUES ($1, $2, $3)",
                )
                .bind(id)
                .bind(&status)
                .bind(&detail)
                .execute(&state.pg)
                .await;
            }
        }
    });
}
