using FluentMigrator;

namespace Aptabase.Data.Migrations;

/// <summary>
/// Monitores (escopo enxuto): checagem de endpoints HTTP e alertas por limite de uso.
/// Tabela global (não por app) — herda as credenciais de platform_alert_settings.
/// </summary>
[Migration(0020)]
public class AddMonitors : Migration
{
    public override void Up()
    {
        Execute.Sql(@"
            CREATE TABLE IF NOT EXISTS monitors (
                id BIGSERIAL PRIMARY KEY,
                name TEXT NOT NULL,
                kind TEXT NOT NULL DEFAULT 'http',        -- 'http' ou 'usage'
                target TEXT NOT NULL,                      -- URL (http) ou métrica (usage)
                threshold DOUBLE PRECISION DEFAULT 0,      -- limite para 'usage'
                interval_seconds INTEGER DEFAULT 300,      -- Frequência de checagem
                enabled BOOLEAN DEFAULT TRUE,
                last_status TEXT DEFAULT 'unknown',        -- 'ok', 'falha', 'unknown'
                last_checked_at TIMESTAMP WITH TIME ZONE,
                last_error TEXT NULL,
                alert_whatsgo BOOLEAN DEFAULT TRUE,
                alert_telegram BOOLEAN DEFAULT TRUE,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
            );

            CREATE TABLE IF NOT EXISTS monitor_history (
                id BIGSERIAL PRIMARY KEY,
                monitor_id BIGINT NOT NULL REFERENCES monitors(id) ON DELETE CASCADE,
                checked_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                status TEXT NOT NULL,
                detail TEXT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_monitor_history_monitor ON monitor_history(monitor_id, checked_at DESC);
        ");
    }

    public override void Down()
    {
        Execute.Sql(@"
            DROP TABLE IF EXISTS monitor_history;
            DROP TABLE IF EXISTS monitors;
        ");
    }
}
