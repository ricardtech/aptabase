using Aptabase.Features.Stats;
using Dapper;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Npgsql;
using System.Collections.Concurrent;

namespace Aptabase.Features.Notification;

public class AlertAppSettingRow
{
    public string AppId { get; set; } = string.Empty;
    public string AppName { get; set; } = string.Empty;
    public string? WhatsGoUrl { get; set; }
    public string? WhatsGoInstance { get; set; }
    public string? WhatsGoToken { get; set; }
    public string? WhatsGoPhone { get; set; }
    public bool? WhatsGoEnabled { get; set; }
    public string? TelegramBotToken { get; set; }
    public string? TelegramChatId { get; set; }
    public bool? TelegramEnabled { get; set; }
    public bool? NotifyCriticalErrors { get; set; }
    public bool? NotifyDailySummary { get; set; }
    public bool? UseGlobal { get; set; }
}

public class ErrorItemRow
{
    public string? ErrorId { get; set; }
    public string? AppId { get; set; }
    public DateTime Timestamp { get; set; }
    public string? ErrorMessage { get; set; }
    public string? ErrorType { get; set; }
    public string? StackTrace { get; set; }
    public string? Platform { get; set; }
    public string? OsName { get; set; }
    public string? OsVersion { get; set; }
    public string? AppVersion { get; set; }
    public string? Severity { get; set; }
}

/// <summary>Resolved alert channels for one app, after global/app precedence is applied.</summary>
public sealed record ResolvedAlertConfig(
    bool WhatsGoEnabled,
    string? WhatsGoUrl,
    string? WhatsGoInstance,
    string? WhatsGoToken,
    string? WhatsGoPhone,
    bool TelegramEnabled,
    string? TelegramBotToken,
    string? TelegramChatId,
    bool NotifyCriticalErrors,
    bool NotifyDailySummary)
{
    public bool HasChannel => WhatsGoEnabled || TelegramEnabled;
}

public class AlertBackgroundService(
    IServiceScopeFactory scopeFactory,
    AlertSender alertSender,
    ILogger<AlertBackgroundService> logger
) : BackgroundService
{
    private readonly IServiceScopeFactory _scopeFactory = scopeFactory;
    private readonly AlertSender _alertSender = alertSender;
    private readonly ILogger<AlertBackgroundService> _logger = logger;
    private static readonly ConcurrentDictionary<string, DateTime> _lastAlertSent = new();
    private static DateTime _lastDailySummarySentDate = DateTime.MinValue;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        _logger.LogInformation("AlertBackgroundService iniciado.");

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await ProcessAlertsAsync(stoppingToken);
                await ProcessDailySummaryAsync(stoppingToken);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Erro no loop principal do AlertBackgroundService.");
            }

            await Task.Delay(TimeSpan.FromSeconds(30), stoppingToken);
        }
    }

    private async Task<ResolvedAlertConfig?> LoadGlobalConfigAsync(NpgsqlConnection conn, CancellationToken cancellationToken)
    {
        const string sql = @"
            SELECT whatsgo_url as WhatsGoUrl, whatsgo_instance as WhatsGoInstance,
                   whatsgo_token as WhatsGoToken, whatsgo_phone as WhatsGoPhone,
                   whatsgo_enabled as WhatsGoEnabled, telegram_bot_token as TelegramBotToken,
                   telegram_chat_id as TelegramChatId, telegram_enabled as TelegramEnabled,
                   notify_critical_errors as NotifyCriticalErrors,
                   notify_daily_summary as NotifyDailySummary
            FROM platform_alert_settings
            WHERE id = 1";

        var global = await conn.QuerySingleOrDefaultAsync<AlertAppSettingRow>(sql);
        return global is null ? null : Resolve(global);
    }

    private static ResolvedAlertConfig Resolve(AlertAppSettingRow row) => new(
        row.WhatsGoEnabled ?? false,
        row.WhatsGoUrl,
        row.WhatsGoInstance,
        row.WhatsGoToken,
        row.WhatsGoPhone,
        row.TelegramEnabled ?? false,
        row.TelegramBotToken,
        row.TelegramChatId,
        row.NotifyCriticalErrors ?? true,
        row.NotifyDailySummary ?? true);

    /// <summary>
    /// Global settings are the default. An app only uses its own row when it explicitly opts out
    /// (app_alert_settings.use_global = false).
    /// </summary>
    private static ResolvedAlertConfig Resolve(AlertAppSettingRow app, ResolvedAlertConfig? global)
    {
        if ((app.UseGlobal ?? true) && global is not null)
        {
            return global;
        }

        return Resolve(app);
    }

    private async Task ProcessAlertsAsync(CancellationToken cancellationToken)
    {
        using var scope = _scopeFactory.CreateScope();
        var dataSource = scope.ServiceProvider.GetRequiredService<NpgsqlDataSource>();
        var queryClient = scope.ServiceProvider.GetRequiredService<IQueryClient>();

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        var global = await LoadGlobalConfigAsync(conn, cancellationToken);

        const string sql = @"
            SELECT a.id as AppId, a.name as AppName,
                   s.whatsgo_url as WhatsGoUrl, s.whatsgo_instance as WhatsGoInstance,
                   s.whatsgo_token as WhatsGoToken, s.whatsgo_phone as WhatsGoPhone,
                   s.whatsgo_enabled as WhatsGoEnabled, s.telegram_bot_token as TelegramBotToken,
                   s.telegram_chat_id as TelegramChatId, s.telegram_enabled as TelegramEnabled,
                   s.notify_critical_errors as NotifyCriticalErrors,
                   s.notify_daily_summary as NotifyDailySummary,
                   s.use_global as UseGlobal
            FROM apps a
            LEFT JOIN app_alert_settings s ON s.app_id = a.id
            WHERE a.deleted_at IS NULL";

        var apps = await conn.QueryAsync<AlertAppSettingRow>(sql);

        foreach (var app in apps)
        {
            var config = Resolve(app, global);
            if (!config.HasChannel || !config.NotifyCriticalErrors)
            {
                continue;
            }

            var appId = app.AppId;
            var appName = string.IsNullOrWhiteSpace(app.AppName) ? appId : app.AppName;

            try
            {
                var errors = await queryClient.NamedQueryAsync<ErrorItemRow>("get_errors__v1", new {
                    app_id = appId,
                    start_date = DateTime.UtcNow.AddMinutes(-10).ToString("yyyy-MM-dd HH:mm:ss"),
                    end_date = DateTime.UtcNow.ToString("yyyy-MM-dd HH:mm:ss"),
                    limit = 10,
                    offset = 0
                }, cancellationToken);

                var errorList = errors.ToList();
                if (errorList.Count == 0)
                {
                    continue;
                }

                string dedupeKey = $"{appId}_{errorList.Count}_{errorList.First().ErrorType}";
                if (_lastAlertSent.TryGetValue(dedupeKey, out var lastSent) && (DateTime.UtcNow - lastSent).TotalMinutes < 15)
                {
                    continue;
                }

                _lastAlertSent[dedupeKey] = DateTime.UtcNow;

                var firstErr = errorList.First();
                string errType = firstErr.ErrorType ?? "Erro de Aplicativo";
                string errMessage = firstErr.ErrorMessage ?? "Falha detectada no aplicativo.";
                var brTime = DateTime.UtcNow.AddHours(-3);

                string whatsGoText = $"🚨 *ALERTA DE ERRO NO APP: {appName}*\n\n" +
                                     $"*Tipo:* `{errType}`\n" +
                                     $"*Mensagem:* {errMessage}\n" +
                                     $"*Ocorrências recentes:* {errorList.Count} nos últimos 10 min.\n" +
                                     $"*Data/Hora:* {brTime:dd/MM/yyyy HH:mm:ss} (Horário de Brasília)\n\n" +
                                     $"Acesse seu painel Aptabase para mais detalhes.";

                string telegramText = $"🚨 <b>ALERTA DE ERRO NO APP: {appName}</b>\n\n" +
                                      $"<b>Tipo:</b> <code>{errType}</code>\n" +
                                      $"<b>Mensagem:</b> {errMessage}\n" +
                                      $"<b>Ocorrências recentes:</b> {errorList.Count} nos últimos 10 min.\n" +
                                      $"<b>Data/Hora:</b> {brTime:dd/MM/yyyy HH:mm:ss} (Horário de Brasília)\n\n" +
                                      $"Acesse seu painel Aptabase para mais detalhes.";

                await DispatchAsync(config, whatsGoText, telegramText, cancellationToken);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Erro ao verificar alertas de erro para o app {AppId}", appId);
            }
        }
    }

    private async Task DispatchAsync(ResolvedAlertConfig config, string whatsGoText, string telegramText, CancellationToken cancellationToken)
    {
        if (config.WhatsGoEnabled && !string.IsNullOrWhiteSpace(config.WhatsGoUrl) && !string.IsNullOrWhiteSpace(config.WhatsGoPhone))
        {
            var result = await _alertSender.SendWhatsGoAsync(
                config.WhatsGoUrl, config.WhatsGoInstance, config.WhatsGoToken, config.WhatsGoPhone, whatsGoText, cancellationToken);
            if (!result.Success)
            {
                _logger.LogWarning("Falha no envio via WhatsGo: {Message}", result.Message);
            }
        }

        if (config.TelegramEnabled && !string.IsNullOrWhiteSpace(config.TelegramBotToken) && !string.IsNullOrWhiteSpace(config.TelegramChatId))
        {
            var result = await _alertSender.SendTelegramAsync(
                config.TelegramBotToken, config.TelegramChatId, telegramText, cancellationToken);
            if (!result.Success)
            {
                _logger.LogWarning("Falha no envio via Telegram: {Message}", result.Message);
            }
        }
    }

    private async Task ProcessDailySummaryAsync(CancellationToken cancellationToken)
    {
        var now = DateTime.UtcNow.AddHours(-3); // Horário de Brasília
        if (now.Hour != 8 || _lastDailySummarySentDate.Date == now.Date)
        {
            return;
        }

        _lastDailySummarySentDate = now.Date;

        using var scope = _scopeFactory.CreateScope();
        var dataSource = scope.ServiceProvider.GetRequiredService<NpgsqlDataSource>();

        await using var conn = await dataSource.OpenConnectionAsync(cancellationToken);
        var global = await LoadGlobalConfigAsync(conn, cancellationToken);

        const string sql = @"
            SELECT a.id as AppId, a.name as AppName,
                   s.whatsgo_url as WhatsGoUrl, s.whatsgo_instance as WhatsGoInstance,
                   s.whatsgo_token as WhatsGoToken, s.whatsgo_phone as WhatsGoPhone,
                   s.whatsgo_enabled as WhatsGoEnabled, s.telegram_bot_token as TelegramBotToken,
                   s.telegram_chat_id as TelegramChatId, s.telegram_enabled as TelegramEnabled,
                   s.notify_critical_errors as NotifyCriticalErrors,
                   s.notify_daily_summary as NotifyDailySummary,
                   s.use_global as UseGlobal
            FROM apps a
            LEFT JOIN app_alert_settings s ON s.app_id = a.id
            WHERE a.deleted_at IS NULL";

        var apps = await conn.QueryAsync<AlertAppSettingRow>(sql);

        foreach (var app in apps)
        {
            var config = Resolve(app, global);
            if (!config.HasChannel || !config.NotifyDailySummary)
            {
                continue;
            }

            var appId = app.AppId;
            var appName = string.IsNullOrWhiteSpace(app.AppName) ? appId : app.AppName;

            try
            {
                string whatsGoSummary = $"📊 *Resumo Diário Aptabase - {appName}*\n" +
                                        $"*Data:* {now:dd/MM/yyyy}\n\n" +
                                        $"Seu aplicativo está ativo e recebendo telemetria com sucesso!\n" +
                                        $"Consulte o painel web para analisar métricas detalhadas de usuários e sessões.";

                string telegramSummary = $"📊 <b>Resumo Diário Aptabase - {appName}</b>\n" +
                                         $"<b>Data:</b> {now:dd/MM/yyyy}\n\n" +
                                         $"Seu aplicativo está ativo e recebendo telemetria com sucesso!\n" +
                                         $"Consulte o painel web para analisar métricas detalhadas de usuários e sessões.";

                await DispatchAsync(config, whatsGoSummary, telegramSummary, cancellationToken);
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Erro ao enviar resumo diário para app {AppId}", appId);
            }
        }
    }
}
