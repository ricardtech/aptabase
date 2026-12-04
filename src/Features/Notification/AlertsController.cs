using Aptabase.Features.Authentication;
using Aptabase.Data;
using Aptabase.Features.Stats;
using Dapper;
using Microsoft.AspNetCore.Mvc;
using Npgsql;

namespace Aptabase.Features.Notification;

public class AlertSettingsDto
{
    public string AppId { get; set; } = string.Empty;
    public string? WhatsGoUrl { get; set; }
    public string? WhatsGoInstance { get; set; }
    public string? WhatsGoToken { get; set; }
    public string? WhatsGoPhone { get; set; }
    public bool WhatsGoEnabled { get; set; }
    public string? TelegramBotToken { get; set; }
    public string? TelegramChatId { get; set; }
    public bool TelegramEnabled { get; set; }
    public bool NotifyCriticalErrors { get; set; } = true;
    public bool NotifyDailySummary { get; set; } = true;

    /// <summary>When true (default), the app inherits the global alert configuration.</summary>
    public bool UseGlobal { get; set; } = true;
}

[ApiController, IsAuthenticated, HasReadAccessToApp]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public class AlertsController(NpgsqlDataSource dataSource, IDbContext db, AlertSender alertSender) : Controller
{
    private readonly NpgsqlDataSource _dataSource = dataSource;
    private readonly IDbContext _db = db;
    private readonly AlertSender _alertSender = alertSender;

    /// <summary>Alert settings hold shared secrets, so only the app owner may create, change or test them.</summary>
    private async Task<bool> CanWriteAsync(string appId) =>
        await _db.HasWriteAccessToApp(appId, HttpContext.GetCurrentUserIdentity(), HttpContext.RequestAborted);

    [HttpGet("/api/apps/{appId}/alerts")]
    public async Task<IActionResult> GetAlerts([FromRoute] string appId)
    {
        if (!await CanWriteAsync(appId)) return Forbid();
        await using var conn = await _dataSource.OpenConnectionAsync();
        const string sql = @"
            SELECT app_id as AppId,
                   whatsgo_url as WhatsGoUrl,
                   whatsgo_instance as WhatsGoInstance,
                   whatsgo_token as WhatsGoToken,
                   whatsgo_phone as WhatsGoPhone,
                   whatsgo_enabled as WhatsGoEnabled,
                   telegram_bot_token as TelegramBotToken,
                   telegram_chat_id as TelegramChatId,
                   telegram_enabled as TelegramEnabled,
                   notify_critical_errors as NotifyCriticalErrors,
                   notify_daily_summary as NotifyDailySummary,
                   use_global as UseGlobal
            FROM app_alert_settings
            WHERE app_id = @appId";

        var settings = await conn.QuerySingleOrDefaultAsync<AlertSettingsDto>(sql, new { appId });
        return Ok(settings ?? new AlertSettingsDto { AppId = appId });
    }

    [HttpPut("/api/apps/{appId}/alerts")]
    public async Task<IActionResult> SaveAlerts([FromRoute] string appId, [FromBody] AlertSettingsDto body)
    {
        if (!await CanWriteAsync(appId)) return Forbid();
        await using var conn = await _dataSource.OpenConnectionAsync();
        const string sql = @"
            INSERT INTO app_alert_settings (
                app_id, whatsgo_url, whatsgo_instance, whatsgo_token, whatsgo_phone, whatsgo_enabled,
                telegram_bot_token, telegram_chat_id, telegram_enabled, notify_critical_errors, notify_daily_summary,
                use_global, updated_at
            ) VALUES (
                @appId, @WhatsGoUrl, @WhatsGoInstance, @WhatsGoToken, @WhatsGoPhone, @WhatsGoEnabled,
                @TelegramBotToken, @TelegramChatId, @TelegramEnabled, @NotifyCriticalErrors, @NotifyDailySummary,
                @UseGlobal, NOW()
            )
            ON CONFLICT (app_id) DO UPDATE SET
                whatsgo_url = EXCLUDED.whatsgo_url,
                whatsgo_instance = EXCLUDED.whatsgo_instance,
                whatsgo_token = EXCLUDED.whatsgo_token,
                whatsgo_phone = EXCLUDED.whatsgo_phone,
                whatsgo_enabled = EXCLUDED.whatsgo_enabled,
                telegram_bot_token = EXCLUDED.telegram_bot_token,
                telegram_chat_id = EXCLUDED.telegram_chat_id,
                telegram_enabled = EXCLUDED.telegram_enabled,
                notify_critical_errors = EXCLUDED.notify_critical_errors,
                notify_daily_summary = EXCLUDED.notify_daily_summary,
                use_global = EXCLUDED.use_global,
                updated_at = NOW()";

        await conn.ExecuteAsync(sql, new
        {
            appId,
            body.WhatsGoUrl,
            body.WhatsGoInstance,
            body.WhatsGoToken,
            body.WhatsGoPhone,
            body.WhatsGoEnabled,
            body.TelegramBotToken,
            body.TelegramChatId,
            body.TelegramEnabled,
            body.NotifyCriticalErrors,
            body.NotifyDailySummary,
            body.UseGlobal
        });

        return Ok(new { success = true, message = "Configurações de alerta salvas com sucesso!" });
    }

    [HttpPost("/api/apps/{appId}/alerts/test-whatsgo")]
    public async Task<IActionResult> TestWhatsGo([FromRoute] string appId, [FromBody] AlertSettingsDto body)
    {
        if (!await CanWriteAsync(appId)) return Forbid();
        if (string.IsNullOrWhiteSpace(body.WhatsGoUrl) || string.IsNullOrWhiteSpace(body.WhatsGoPhone))
        {
            return BadRequest(new { success = false, message = "URL da API do WhatsGo e Telefone de destino são obrigatórios." });
        }

        var token = body.WhatsGoToken;
        if (string.IsNullOrWhiteSpace(token))
        {
            await using var conn = await _dataSource.OpenConnectionAsync();
            token = await conn.QuerySingleOrDefaultAsync<string>(
                "SELECT whatsgo_token FROM app_alert_settings WHERE app_id = @appId", new { appId });
        }

        var message = "🔔 *Aptabase - Teste de Alerta WhatsGo*\n\n" +
                      "Conexão com a API do WhatsGo realizada com sucesso!\n" +
                      "Você receberá notificações instantâneas sobre erros críticos e o resumo diário de telemetria.";

        var result = await _alertSender.SendWhatsGoAsync(
            body.WhatsGoUrl, body.WhatsGoInstance, token, body.WhatsGoPhone, message, HttpContext.RequestAborted);

        return result.Success
            ? Ok(new { success = true, message = result.Message })
            : BadRequest(new { success = false, message = result.Message });
    }

    [HttpPost("/api/apps/{appId}/alerts/test-telegram")]
    public async Task<IActionResult> TestTelegram([FromRoute] string appId, [FromBody] AlertSettingsDto body)
    {
        if (!await CanWriteAsync(appId)) return Forbid();
        if (string.IsNullOrWhiteSpace(body.TelegramBotToken) || string.IsNullOrWhiteSpace(body.TelegramChatId))
        {
            return BadRequest(new { success = false, message = "Token do Bot e Chat ID do Telegram são obrigatórios." });
        }

        var message = "🔔 <b>Aptabase - Teste de Alerta Telegram</b>\n\n" +
                      "Conexão com o Bot do Telegram realizada com sucesso!\n" +
                      "Você receberá notificações instantâneas sobre erros críticos e o resumo diário de telemetria.";

        var result = await _alertSender.SendTelegramAsync(
            body.TelegramBotToken, body.TelegramChatId, message, HttpContext.RequestAborted);

        return result.Success
            ? Ok(new { success = true, message = result.Message })
            : BadRequest(new { success = false, message = result.Message });
    }
}
