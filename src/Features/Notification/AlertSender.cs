using System.Text;
using System.Text.Json;

namespace Aptabase.Features.Notification;

public record AlertSendResult(bool Success, string Message);

/// <summary>
/// Shared transport for WhatsGo (WhatsApp) and Telegram alerts.
/// Kept in one place so the background service and both controllers behave the same.
/// </summary>
public class AlertSender(IHttpClientFactory httpClientFactory, ILogger<AlertSender> logger)
{
    private readonly IHttpClientFactory _httpClientFactory = httpClientFactory;
    private readonly ILogger<AlertSender> _logger = logger;

    public async Task<AlertSendResult> SendWhatsGoAsync(
        string url,
        string? instance,
        string? token,
        string phone,
        string message,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var client = _httpClientFactory.CreateClient();
            client.Timeout = TimeSpan.FromSeconds(30);

            var baseUrl = url.Trim().TrimEnd('/');
            var inst = string.IsNullOrWhiteSpace(instance) ? "default" : instance.Trim();
            var cleanToken = token?.Trim().Trim('"', '\'');
            var cleanPhone = NormalizePhone(phone);

            var endpoint = $"{baseUrl}/v1/message/sendText";
            var payload = new
            {
                instance = inst,
                to = cleanPhone,
                text = message
            };

            using var request = new HttpRequestMessage(HttpMethod.Post, endpoint);
            if (!string.IsNullOrWhiteSpace(cleanToken))
            {
                request.Headers.TryAddWithoutValidation("X-API-Key", cleanToken);
            }
            request.Content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");

            var response = await client.SendAsync(request, cancellationToken);
            var responseText = await response.Content.ReadAsStringAsync(cancellationToken);

            _logger.LogInformation("WhatsGo message sent to {Endpoint}: Status={StatusCode}", endpoint, response.StatusCode);

            if (response.IsSuccessStatusCode)
            {
                return new AlertSendResult(true, "Mensagem enviada com sucesso para o WhatsApp!");
            }

            return new AlertSendResult(false, $"WhatsGo API retornou status {(int)response.StatusCode}: {responseText}");
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Falha ao disparar WhatsGo");
            return new AlertSendResult(false, $"Falha na conexão com WhatsGo: {ex.Message}");
        }
    }

    public async Task<AlertSendResult> SendTelegramAsync(
        string token,
        string chatId,
        string message,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var client = _httpClientFactory.CreateClient();
            client.Timeout = TimeSpan.FromSeconds(30);

            var rawToken = token.Trim();
            var cleanToken = rawToken.StartsWith("bot", StringComparison.OrdinalIgnoreCase) ? rawToken[3..] : rawToken;
            var cleanChatId = chatId.Trim();

            var endpoint = $"https://api.telegram.org/bot{cleanToken}/sendMessage";
            var payload = new
            {
                chat_id = cleanChatId,
                text = message,
                parse_mode = "HTML"
            };

            using var request = new HttpRequestMessage(HttpMethod.Post, endpoint);
            request.Content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");

            var response = await client.SendAsync(request, cancellationToken);
            var responseText = await response.Content.ReadAsStringAsync(cancellationToken);

            _logger.LogInformation("Telegram message sent: Status={StatusCode}", response.StatusCode);

            if (response.IsSuccessStatusCode)
            {
                return new AlertSendResult(true, "Mensagem enviada com sucesso para o Telegram!");
            }

            try
            {
                using var jsonDoc = JsonDocument.Parse(responseText);
                if (jsonDoc.RootElement.TryGetProperty("description", out var description))
                {
                    return new AlertSendResult(false, $"Telegram API recusou o envio: {description.GetString()}");
                }
            }
            catch (JsonException)
            {
                // Response was not JSON, fall back to the raw status below.
            }

            return new AlertSendResult(false, $"Telegram API retornou status {(int)response.StatusCode}: {responseText}");
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Falha ao disparar Telegram");
            return new AlertSendResult(false, $"Falha na conexão com Telegram: {ex.Message}");
        }
    }

    private static string NormalizePhone(string phone) =>
        phone.Replace("+", "").Replace(" ", "").Replace("-", "").Replace("(", "").Replace(")", "").Trim();
}
