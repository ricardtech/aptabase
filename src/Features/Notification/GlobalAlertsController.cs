using Aptabase.Features.Authentication;
using Dapper;
using Microsoft.AspNetCore.Mvc;
using Npgsql;

namespace Aptabase.Features.Notification;

/// <summary>
/// Global alert configuration: one setup applies to every application.
/// Each app can opt out and use its own settings (app_alert_settings.use_global = false).
/// Restricted to the instance owner (first registered user) because it stores shared credentials.
/// </summary>
[ApiController, IsAuthenticated]
[ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
public class GlobalAlertsController(NpgsqlDataSource dataSource, AlertSender alertSender) : Controller
{
    private readonly NpgsqlDataSource _dataSource = dataSource;
    private readonly AlertSender _alertSender = alertSender;

    /// <summary>
    /// The global row holds WhatsGo/Telegram secrets shared by every app, so only the instance owner
    /// (the first user created) may read or change it. Other authenticated users get 403 instead of 401
    /// so the UI can explain the permission.
    /// </summary>
    private async Task<bool> IsInstanceOwnerAsync()
    {
        var currentUserId = HttpContext.GetCurrentUserIdentity().Id;
        await using var conn = await _dataSource.OpenConnectionAsync();
        var ownerId = await conn.QuerySingleOrDefaultAsync<string>(
            "SELECT id FROM users ORDER BY created_at ASC LIMIT 1");
        return !string.IsNullOrEmpty(ownerId) && ownerId == currentUserId;
    }

    private async Task<IActionResult?> ForbidIfNotOwnerAsync() =>
        await IsInstanceOwnerAsync()
            ? null
            : StatusCode(403, new { success = false, message = "Apenas o proprietário da instância pode alterar os alertas globais." });

    [HttpGet("/api/alerts/global")]
    public async Task<IActionResult> GetGlobalAlerts()
    {
        if (await ForbidIfNotOwnerAsync() is { } forbidden) return forbidden;
        await using var conn = await _dataSource.OpenConnectionAsync();
        const string sql = @"
            SELECT 'global' as AppId,
                   whatsgo_url as WhatsGoUrl,
                   whatsgo_instance as WhatsGoInstance,
                   whatsgo_token as WhatsGoToken,
                   whatsgo_phone as WhatsGoPhone,
                   whatsgo_enabled as WhatsGoEnabled,
                   telegram_bot_token as TelegramBotToken,
                   telegram_chat_id as TelegramChatId,
                   telegram_enabled as TelegramEnabled,
                   notify_critical_errors as NotifyCriticalErrors,
                   notify_daily_summary as NotifyDailySummary
            FROM platform_alert_settings
            WHERE id = 1";

        var settings = await conn.QuerySingleOrDefaultAsync<AlertSettingsDto>(sql);
        return Ok(settings ?? new AlertSettingsDto { AppId = "global" });
    }

    [HttpPut("/api/alerts/global")]
    public async Task<IActionResult> SaveGlobalAlerts([FromBody] AlertSettingsDto body)
    {
        if (await ForbidIfNotOwnerAsync() is { } forbidden) return forbidden;
        await using var conn = await _dataSource.OpenConnectionAsync();
        const string sql = @"
            INSERT INTO platform_alert_settings (
                id, whatsgo_url, whatsgo_instance, whatsgo_token, whatsgo_phone, whatsgo_enabled,
                telegram_bot_token, telegram_chat_id, telegram_enabled, notify_critical_errors, notify_daily_summary, updated_at
            ) VALUES (
                1, @WhatsGoUrl, @WhatsGoInstance, @WhatsGoToken, @WhatsGoPhone, @WhatsGoEnabled,
                @TelegramBotToken, @TelegramChatId, @TelegramEnabled, @NotifyCriticalErrors, @NotifyDailySummary, NOW()
            )
            ON CONFLICT (id) DO UPDATE SET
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
                updated_at = NOW()";

        await conn.ExecuteAsync(sql, new
        {
            body.WhatsGoUrl,
            body.WhatsGoInstance,
            body.WhatsGoToken,
            body.WhatsGoPhone,
            body.WhatsGoEnabled,
            body.TelegramBotToken,
            body.TelegramChatId,
            body.TelegramEnabled,
            body.NotifyCriticalErrors,
            body.NotifyDailySummary
        });

        return Ok(new { success = true, message = "Configurações globais de alerta salvas com sucesso!" });
    }

    [HttpPost("/api/alerts/global/test-whatsgo")]
    public async Task<IActionResult> TestWhatsGo([FromBody] AlertSettingsDto body)
    {
        if (await ForbidIfNotOwnerAsync() is { } forbidden) return forbidden;
        if (string.IsNullOrWhiteSpace(body.WhatsGoUrl) || string.IsNullOrWhiteSpace(body.WhatsGoPhone))
        {
            return BadRequest(new { success = false, message = "URL da API do WhatsGo e Telefone de destino são obrigatórios." });
        }

        var token = body.WhatsGoToken;
        if (string.IsNullOrWhiteSpace(token))
        {
            await using var conn = await _dataSource.OpenConnectionAsync();
            token = await conn.QuerySingleOrDefaultAsync<string>(
                "SELECT whatsgo_token FROM platform_alert_settings WHERE id = 1");
        }

        var message = "🔔 *Aptabase - Teste de Alerta Global (WhatsGo)*\n\n" +
                      "Configuração global validada com sucesso!\n" +
                      "Todos os aplicativos passarão a notificar erros críticos e resumo diário neste destino.";

        var result = await _alertSender.SendWhatsGoAsync(
            body.WhatsGoUrl, body.WhatsGoInstance, token, body.WhatsGoPhone, message, HttpContext.RequestAborted);

        return result.Success
            ? Ok(new { success = true, message = result.Message })
            : BadRequest(new { success = false, message = result.Message });
    }

    [HttpPost("/api/alerts/global/test-telegram")]
    public async Task<IActionResult> TestTelegram([FromBody] AlertSettingsDto body)
    {
        if (await ForbidIfNotOwnerAsync() is { } forbidden) return forbidden;
        if (string.IsNullOrWhiteSpace(body.TelegramBotToken) || string.IsNullOrWhiteSpace(body.TelegramChatId))
        {
            return BadRequest(new { success = false, message = "Token do Bot e Chat ID do Telegram são obrigatórios." });
        }

        var message = "🔔 <b>Aptabase - Teste de Alerta Global (Telegram)</b>\n\n" +
                      "Configuração global validada com sucesso!\n" +
                      "Todos os aplicativos passarão a notificar erros críticos e resumo diário neste destino.";

        var result = await _alertSender.SendTelegramAsync(
            body.TelegramBotToken, body.TelegramChatId, message, HttpContext.RequestAborted);

        return result.Success
            ? Ok(new { success = true, message = result.Message })
            : BadRequest(new { success = false, message = result.Message });
    }
}
