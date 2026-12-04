using FluentMigrator;

namespace Aptabase.Data.Migrations;

[Migration(0019)]
public class AddGlobalAlertSettings : Migration
{
    public override void Up()
    {
        Execute.Sql(@"
            CREATE TABLE IF NOT EXISTS platform_alert_settings (
                id SMALLINT PRIMARY KEY DEFAULT 1,
                whatsgo_url TEXT NULL,
                whatsgo_instance TEXT NULL,
                whatsgo_token TEXT NULL,
                whatsgo_phone TEXT NULL,
                whatsgo_enabled BOOLEAN DEFAULT FALSE,
                telegram_bot_token TEXT NULL,
                telegram_chat_id TEXT NULL,
                telegram_enabled BOOLEAN DEFAULT FALSE,
                notify_critical_errors BOOLEAN DEFAULT TRUE,
                notify_daily_summary BOOLEAN DEFAULT TRUE,
                created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
                updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
            );

            INSERT INTO platform_alert_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

            -- Existing per-app configurations keep working (use_global = false).
            -- Only apps without a row, or rows saved by the new UI, inherit the global config.
            ALTER TABLE app_alert_settings ADD COLUMN IF NOT EXISTS use_global BOOLEAN DEFAULT FALSE;
        ");
    }

    public override void Down()
    {
        Execute.Sql(@"
            ALTER TABLE app_alert_settings DROP COLUMN IF EXISTS use_global;
            DROP TABLE IF EXISTS platform_alert_settings;
        ");
    }
}
