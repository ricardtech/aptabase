using Dapper;
using ClickHouse.Client.ADO;
using Aptabase.Features;

namespace Aptabase.Data;

public interface IClickHouseMigrationRunner
{ 
    void MigrateUp();
}

public class ClickHouseMigrationRunner : IClickHouseMigrationRunner
{
    private readonly ClickHouseConnection _conn;
    private readonly EnvSettings _env;
    private readonly ILogger<ClickHouseMigrationRunner> _logger;

    public ClickHouseMigrationRunner(ClickHouseConnection conn, EnvSettings env, ILogger<ClickHouseMigrationRunner> logger)
    {
        _env = env ?? throw new ArgumentNullException(nameof(env));
        _conn = conn ?? throw new ArgumentNullException(nameof(conn));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    public void MigrateUp()
    {
        var pathToMigrations = Path.Combine(_env.EtcDirectoryPath, "clickhouse");
        var files = Directory.GetFiles(pathToMigrations, "*.sql").OrderBy(x => x);
        foreach (string file in files)
        {
            var content = File.ReadAllText(file);
            _logger.LogDebug($"Executing ClickHouse migration: {file}");
            _conn.Execute(content);
        }

        ApplyRetentionPolicy();
    }

    /// <summary>
    /// Keeps the ClickHouse table TTL in sync with EVENTS_RETENTION_DAYS (default 90 days).
    /// Rows already stored with a longer TTL are dropped at the next merge, no mutation needed.
    /// </summary>
    private void ApplyRetentionPolicy()
    {
        var days = Math.Max(1, _env.EventsRetentionDays);
        foreach (var table in new[] { "events", "error_events" })
        {
            try
            {
                _conn.Execute($"ALTER TABLE {table} MODIFY TTL toDateTime(timestamp) + INTERVAL {days} DAY");
                _logger.LogInformation($"Retention for {table} set to {days} days.");
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, $"Could not update retention TTL for {table}.");
            }
        }
    }
}