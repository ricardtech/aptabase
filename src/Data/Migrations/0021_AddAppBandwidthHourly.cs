using FluentMigrator;

namespace Aptabase.Data.Migrations;

/// <summary>
/// Armazena o consumo real de banda HTTP (entrada/saída) e contagem de requisições
/// agregado por aplicativo e hora, alimentado pelo BandwidthMiddleware em memória.
/// </summary>
[Migration(0021)]
public class AddAppBandwidthHourly : Migration
{
    public override void Up()
    {
        Execute.Sql(@"
            CREATE TABLE IF NOT EXISTS app_bandwidth_hourly (
                app_id TEXT NOT NULL,
                bucket_hour TIMESTAMP WITH TIME ZONE NOT NULL,
                inbound_bytes BIGINT NOT NULL DEFAULT 0,
                outbound_bytes BIGINT NOT NULL DEFAULT 0,
                requests_count BIGINT NOT NULL DEFAULT 0,
                PRIMARY KEY (app_id, bucket_hour)
            );

            CREATE INDEX IF NOT EXISTS idx_app_bandwidth_hourly_bucket
                ON app_bandwidth_hourly (bucket_hour DESC);
        ");
    }

    public override void Down()
    {
        Execute.Sql(@"
            DROP TABLE IF EXISTS app_bandwidth_hourly;
        ");
    }
}
