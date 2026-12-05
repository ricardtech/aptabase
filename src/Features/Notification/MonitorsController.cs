using Aptabase.Features.Authentication;
using Dapper;
using Microsoft.AspNetCore.Mvc;
using Npgsql;

namespace Aptabase.Features.Notification;

[ApiController]
public class MonitorsController : Controller
{
    private readonly NpgsqlDataSource _dataSource;
    private readonly ILogger<MonitorsController> _logger;

    public MonitorsController(NpgsqlDataSource dataSource, ILogger<MonitorsController> logger)
    {
        _dataSource = dataSource;
        _logger = logger;
    }

    private bool IsOwner()
    {
        // Somente o proprietário da instância pode gerenciar monitores
        return HttpContext.User.IsInRole("Owner") || HttpContext.User.HasClaim("is_instance_owner", "true");
    }

    [HttpGet("/api/monitors")]
    public async Task<IActionResult> List(CancellationToken ct)
    {
        if (!IsOwner()) return Forbid();
        await using var conn = await _dataSource.OpenConnectionAsync(ct);
        var rows = await conn.QueryAsync<MonitorDto>(new CommandDefinition("SELECT id, name, kind, target, threshold, interval_seconds AS intervalSeconds, enabled, last_status AS lastStatus, last_checked_at AS lastCheckedAt, alert_whatsgo AS alertWhatsGo, alert_telegram AS alertTelegram FROM monitors ORDER BY id", cancellationToken: ct));
        return Ok(rows);
    }

    [HttpPost("/api/monitors")]
    public async Task<IActionResult> Create([FromBody] MonitorDto body, CancellationToken ct)
    {
        if (!IsOwner()) return Forbid();
        if (string.IsNullOrWhiteSpace(body.Name) || string.IsNullOrWhiteSpace(body.Target))
            return BadRequest("Nome e destino são obrigatórios.");

        await using var conn = await _dataSource.OpenConnectionAsync(ct);
        var id = await conn.QuerySingleAsync<long>(new CommandDefinition(@"
            INSERT INTO monitors (name, kind, target, threshold, interval_seconds, enabled, alert_whatsgo, alert_telegram)
            VALUES (@Name, @Kind, @Target, @Threshold, @IntervalSeconds, @Enabled, @AlertWhatsGo, @AlertTelegram)
            RETURNING id",
            new {
                body.Name,
                Kind = string.IsNullOrWhiteSpace(body.Kind) ? "http" : body.Kind,
                body.Target,
                body.Threshold,
                IntervalSeconds = body.IntervalSeconds <= 0 ? 300 : body.IntervalSeconds,
                body.Enabled,
                body.AlertWhatsGo,
                body.AlertTelegram
            }, cancellationToken: ct));
        return Ok(new { id });
    }

    [HttpPut("/api/monitors/{id}")]
    public async Task<IActionResult> Update(long id, [FromBody] MonitorDto body, CancellationToken ct)
    {
        if (!IsOwner()) return Forbid();
        await using var conn = await _dataSource.OpenConnectionAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition(@"
            UPDATE monitors SET name = @Name, kind = @Kind, target = @Target, threshold = @Threshold,
                   interval_seconds = @IntervalSeconds, enabled = @Enabled,
                   alert_whatsgo = @AlertWhatsGo, alert_telegram = @AlertTelegram, updated_at = NOW()
            WHERE id = @Id",
            new { Id = id, body.Name, body.Kind, body.Target, body.Threshold, body.IntervalSeconds, body.Enabled, body.AlertWhatsGo, body.AlertTelegram }, cancellationToken: ct));
        return Ok(new { });
    }

    [HttpDelete("/api/monitors/{id}")]
    public async Task<IActionResult> Delete(long id, CancellationToken ct)
    {
        if (!IsOwner()) return Forbid();
        await using var conn = await _dataSource.OpenConnectionAsync(ct);
        await conn.ExecuteAsync(new CommandDefinition("DELETE FROM monitors WHERE id = @Id", new { Id = id }, cancellationToken: ct));
        return Ok(new { });
    }

    [HttpGet("/api/monitors/{id}/history")]
    public async Task<IActionResult> History(long id, CancellationToken ct)
    {
        if (!IsOwner()) return Forbid();
        await using var conn = await _dataSource.OpenConnectionAsync(ct);
        var rows = await conn.QueryAsync<MonitorHistoryDto>(new CommandDefinition(
            "SELECT checked_at AS checkedAt, status, detail FROM monitor_history WHERE monitor_id = @Id ORDER BY checked_at DESC LIMIT 100",
            new { Id = id }, cancellationToken: ct));
        return Ok(rows);
    }

    public sealed record MonitorDto(
        long Id, string Name, string Kind, string Target, double Threshold,
        int IntervalSeconds, bool Enabled, string? LastStatus, DateTime? LastCheckedAt,
        bool AlertWhatsGo, bool AlertTelegram);

    public sealed record MonitorHistoryDto(DateTime CheckedAt, string Status, string? Detail);
}
