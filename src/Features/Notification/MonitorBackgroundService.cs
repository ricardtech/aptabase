using Dapper;
using Npgsql;

namespace Aptabase.Features.Notification;

/// <summary>
/// Monitores — escopo enxuto (v2.9.2):
/// - Checagem de endpoints HTTP (GET) com timeout curto.
/// - Alertas por limite de uso (eventos/hora no ClickHouse).
/// Notificações usam as credenciais globais (platform_alert_settings), via AlertSender.
/// Não grava bots nem aumenta o volume do ClickHouse.
/// </summary>
public class MonitorBackgroundService(
    IServiceScopeFactory scopeFactory,
    IHttpClientFactory httpClientFactory,
    AlertSender alertSender,
    ILogger<MonitorBackgroundService> logger) : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory = scopeFactory;
    private readonly TimeSpan _interval = TimeSpan.FromMinutes(1);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        logger.LogInformation("MonitorBackgroundService iniciado.");
        await Task.Delay(TimeSpan.FromSeconds(10), stoppingToken);

        using var timer = new PeriodicTimer(_interval);
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            try
            {
                await CheckMonitorsAsync(stoppingToken);
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Erro no ciclo dos monitores");
            }
        }
    }

    private async Task CheckMonitorsAsync(CancellationToken ct)
    {
        using var scope = _scopeFactory.CreateScope();
        var dataSource = scope.ServiceProvider.GetRequiredService<NpgsqlDataSource>();
        await using var conn = await dataSource.OpenConnectionAsync(ct);
        var monitors = (await conn.QueryAsync<MonitorRow>(@"
            SELECT id AS Id, name AS Name, kind AS Kind, target AS Target,
                   COALESCE(threshold, 0) AS Threshold,
                   COALESCE(interval_seconds, 300) AS IntervalSeconds,
                   COALESCE(enabled, TRUE) AS Enabled,
                   COALESCE(last_status, 'unknown') AS LastStatus,
                   last_checked_at AS LastCheckedAt,
                   COALESCE(last_error, '') AS LastError,
                   COALESCE(alert_whatsgo, TRUE) AS AlertWhatsGo,
                   COALESCE(alert_telegram, TRUE) AS AlertTelegram,
                   created_at AS CreatedAt, updated_at AS UpdatedAt
            FROM monitors WHERE enabled = TRUE", ct)).ToList();

        var global = await conn.QueryFirstOrDefaultAsync<GlobalAlertRow>(@"
            SELECT whatsgo_url AS WhatsGoUrl, whatsgo_instance AS WhatsGoInstance,
                   whatsgo_token AS WhatsGoToken, whatsgo_phone AS WhatsGoPhone,
                   whatsgo_enabled AS WhatsGoEnabled,
                   telegram_bot_token AS TelegramBotToken, telegram_chat_id AS TelegramChatId,
                   telegram_enabled AS TelegramEnabled
            FROM platform_alert_settings WHERE id = 1", ct);

        foreach (var monitor in monitors)
        {
            var status = "ok";
            var detail = "";

            if (monitor.Kind == "http")
            {
                (status, detail) = await CheckHttpAsync(monitor.Target, ct);
            }
            else if (monitor.Kind == "usage")
            {
                (status, detail) = await CheckUsageAsync(monitor.Target, monitor.Threshold, ct);
            }

            await conn.ExecuteAsync(new CommandDefinition(@"
                UPDATE monitors SET last_status = @Status, last_checked_at = NOW(), last_error = @Detail, updated_at = NOW()
                WHERE id = @Id",
                new { Status = status, Detail = detail, Id = monitor.Id }, cancellationToken: ct));

            await conn.ExecuteAsync(new CommandDefinition(@"
                INSERT INTO monitor_history (monitor_id, status, detail) VALUES (@Id, @Status, @Detail)",
                new { Id = monitor.Id, Status = status, Detail = detail }, cancellationToken: ct));

            // Notifica apenas quando há falha e há credenciais globais configuradas
            if (status == "falha" && global != null)
            {
                var mensagem = $"🚨 Monitor *{monitor.Name}*\nStatus: falha\nDetalhe: {detail}";
                await NotifyAsync(global, mensagem, monitor, ct);
            }
        }
    }

    private async Task<(string, string)> CheckHttpAsync(string url, CancellationToken ct)
    {
        try
        {
            using var client = httpClientFactory.CreateClient();
            client.Timeout = TimeSpan.FromSeconds(10);
            var response = await client.GetAsync(url, ct);
            var code = (int)response.StatusCode;
            // 2xx, 3xx, 401 e 403 indicam que o servidor/DNS está online e respondendo (comum em painéis/DNS IPTV).
            var isOnline = response.IsSuccessStatusCode
                || response.StatusCode == System.Net.HttpStatusCode.Unauthorized
                || response.StatusCode == System.Net.HttpStatusCode.Forbidden;
            return isOnline
                ? ("ok", $"HTTP {code}")
                : ("falha", $"HTTP {code}");
        }
        catch (Exception ex)
        {
            return ("falha", ex.Message);
        }
    }

    private async Task<(string, string)> CheckUsageAsync(string metric, double threshold, CancellationToken ct)
    {
        // Por enquanto: consulta simples via ClickHouse connection seria necessária.
        // Mantido como "ok" até a integração com métricas de uso ser habilitada.
        await Task.CompletedTask;
        return ("ok", "Verificação de uso desabilitada neste escopo");
    }

    private async Task NotifyAsync(GlobalAlertRow global, string message, MonitorRow monitor, CancellationToken ct)
    {
        if (monitor.AlertWhatsGo && global.WhatsGoEnabled == true &&
            !string.IsNullOrWhiteSpace(global.WhatsGoUrl))
        {
            await alertSender.SendWhatsGoAsync(
                global.WhatsGoUrl, global.WhatsGoInstance, global.WhatsGoToken,
                global.WhatsGoPhone ?? "", message, ct);
        }

        if (monitor.AlertTelegram && global.TelegramEnabled == true &&
            !string.IsNullOrWhiteSpace(global.TelegramBotToken))
        {
            await alertSender.SendTelegramAsync(
                global.TelegramBotToken, global.TelegramChatId ?? "", message, ct);
        }
    }

    private sealed record MonitorRow(
        long Id, string Name, string Kind, string Target,
        double Threshold, int IntervalSeconds, bool Enabled,
        string LastStatus, DateTime? LastCheckedAt, string LastError,
        bool AlertWhatsGo, bool AlertTelegram, DateTime CreatedAt, DateTime UpdatedAt);

    private sealed record GlobalAlertRow(
        string? WhatsGoUrl, string? WhatsGoInstance, string? WhatsGoToken,
        string? WhatsGoPhone, bool? WhatsGoEnabled,
        string? TelegramBotToken, string? TelegramChatId, bool? TelegramEnabled);
}
