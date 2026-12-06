using Aptabase.Features.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Npgsql;

namespace Aptabase.Features.Stats;

public record BandwidthSeriesPoint(DateTime Period, long InboundBytes, long OutboundBytes, long RequestsCount);

public record BandwidthAppConsumer(string AppId, string AppName, long InboundBytes, long OutboundBytes, long RequestsCount);

public record BandwidthSummaryResponse(
    long TotalInboundBytes,
    long TotalOutboundBytes,
    long TotalRequests,
    List<BandwidthSeriesPoint> Series,
    List<BandwidthAppConsumer> TopApps);

[Authorize]
[ApiController]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public class BandwidthController(NpgsqlDataSource dataSource) : Controller
{
    [HttpGet("/api/_stats/bandwidth")]
    public async Task<IActionResult> GetBandwidth(
        [FromQuery] string? appId,
        [FromQuery] DateTime? startDate,
        [FromQuery] DateTime? endDate,
        CancellationToken cancellationToken)
    {
        var user = this.GetCurrentUserIdentity();
        var to = endDate?.ToUniversalTime() ?? DateTime.UtcNow;
        var from = startDate?.ToUniversalTime() ?? to.AddHours(-24);

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);

        const string seriesSql = @"
            SELECT b.bucket_hour AS period,
                   COALESCE(SUM(b.inbound_bytes), 0)::BIGINT AS inbound_bytes,
                   COALESCE(SUM(b.outbound_bytes), 0)::BIGINT AS outbound_bytes,
                   COALESCE(SUM(b.requests_count), 0)::BIGINT AS requests_count
            FROM app_bandwidth_hourly b
            INNER JOIN apps a ON a.id = b.app_id
            WHERE a.deleted_at IS NULL
              AND (a.owner_id = @userId OR EXISTS (SELECT 1 FROM app_shares s WHERE s.app_id = a.id AND s.email = @userEmail))
              AND (@appId IS NULL OR b.app_id = @appId)
              AND b.bucket_hour >= date_trunc('hour', @from)
              AND b.bucket_hour <= date_trunc('hour', @to)
            GROUP BY b.bucket_hour
            ORDER BY b.bucket_hour ASC;";

        var series = new List<BandwidthSeriesPoint>();
        long totalInbound = 0;
        long totalOutbound = 0;
        long totalRequests = 0;

        await using (var cmd = new NpgsqlCommand(seriesSql, conn))
        {
            cmd.Parameters.AddWithValue("userId", user.Id);
            cmd.Parameters.AddWithValue("userEmail", user.Email);
            cmd.Parameters.AddWithValue("appId", (object?)appId ?? DBNull.Value);
            cmd.Parameters.AddWithValue("from", from);
            cmd.Parameters.AddWithValue("to", to);

            await using var reader = await cmd.ExecuteReaderAsync(cancellationToken);
            while (await reader.ReadAsync(cancellationToken))
            {
                var inbound = reader.GetInt64(1);
                var outbound = reader.GetInt64(2);
                var requests = reader.GetInt64(3);
                totalInbound += inbound;
                totalOutbound += outbound;
                totalRequests += requests;
                series.Add(new BandwidthSeriesPoint(reader.GetDateTime(0), inbound, outbound, requests));
            }
        }

        const string topAppsSql = @"
            SELECT a.id,
                   a.name,
                   COALESCE(SUM(b.inbound_bytes), 0)::BIGINT AS inbound_bytes,
                   COALESCE(SUM(b.outbound_bytes), 0)::BIGINT AS outbound_bytes,
                   COALESCE(SUM(b.requests_count), 0)::BIGINT AS requests_count
            FROM app_bandwidth_hourly b
            INNER JOIN apps a ON a.id = b.app_id
            WHERE a.deleted_at IS NULL
              AND (a.owner_id = @userId OR EXISTS (SELECT 1 FROM app_shares s WHERE s.app_id = a.id AND s.email = @userEmail))
              AND (@appId IS NULL OR b.app_id = @appId)
              AND b.bucket_hour >= date_trunc('hour', @from)
              AND b.bucket_hour <= date_trunc('hour', @to)
            GROUP BY a.id, a.name
            ORDER BY (SUM(b.inbound_bytes) + SUM(b.outbound_bytes)) DESC
            LIMIT 8;";

        var topApps = new List<BandwidthAppConsumer>();
        await using (var cmd = new NpgsqlCommand(topAppsSql, conn))
        {
            cmd.Parameters.AddWithValue("userId", user.Id);
            cmd.Parameters.AddWithValue("userEmail", user.Email);
            cmd.Parameters.AddWithValue("appId", (object?)appId ?? DBNull.Value);
            cmd.Parameters.AddWithValue("from", from);
            cmd.Parameters.AddWithValue("to", to);

            await using var reader = await cmd.ExecuteReaderAsync(cancellationToken);
            while (await reader.ReadAsync(cancellationToken))
            {
                topApps.Add(new BandwidthAppConsumer(
                    reader.GetString(0),
                    reader.GetString(1),
                    reader.GetInt64(2),
                    reader.GetInt64(3),
                    reader.GetInt64(4)));
            }
        }

        return Ok(new BandwidthSummaryResponse(totalInbound, totalOutbound, totalRequests, series, topApps));
    }
}
