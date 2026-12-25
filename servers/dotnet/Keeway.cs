using System.Globalization;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Shop;

/// <summary>Starts a checkout. Amount is text, like "18500.00", never a double.</summary>
public record SessionParams(
    [property: JsonPropertyName("amount")] string Amount,
    [property: JsonPropertyName("currency")] string Currency,
    [property: JsonPropertyName("reference")] string Reference,
    [property: JsonPropertyName("description")] string Description,
    [property: JsonPropertyName("success_url")] string SuccessUrl,
    [property: JsonPropertyName("cancel_url")] string CancelUrl);

public record Session(
    [property: JsonPropertyName("id")] string Id,
    [property: JsonPropertyName("client_secret")] string ClientSecret,
    [property: JsonPropertyName("status")] string Status);

public class KeewayException(string message) : Exception(message);

/// <summary>Talks to the Keeway API and checks webhooks. Copy it into your project.</summary>
public class Keeway
{
    private readonly HttpClient http;

    public Keeway(HttpClient http, IConfiguration config)
    {
        this.http = http;
        http.BaseAddress = new Uri(config["KEEWAY_API_URL"] ?? "https://api.keeway.io");
        http.Timeout = TimeSpan.FromSeconds(15);
        http.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", config["KEEWAY_SECRET_KEY"]);
    }

    public Task<Session> CreateSession(SessionParams session, string idempotencyKey)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, "/v1/checkout/sessions") { Content = JsonContent.Create(session) };
        request.Headers.Add("Idempotency-Key", idempotencyKey);
        return Send(request);
    }

    public Task<Session> RetrieveSession(string id) =>
        Send(new HttpRequestMessage(HttpMethod.Get, $"/v1/checkout/sessions/{Uri.EscapeDataString(id)}"));

    private async Task<Session> Send(HttpRequestMessage request)
    {
        try
        {
            using var response = await http.SendAsync(request);
            if (!response.IsSuccessStatusCode)
                throw new KeewayException($"{(int)response.StatusCode} {await response.Content.ReadAsStringAsync()}");
            return (await response.Content.ReadFromJsonAsync<Session>())!;
        }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException or JsonException)
        {
            throw new KeewayException(e.Message);
        }
    }

    /// <summary>True only if Keeway signed this exact body with one of the secrets.</summary>
    public static bool IsSigned(byte[] rawBody, string? header, params string?[] secrets)
    {
        var parts = (header ?? "").Split(',', StringSplitOptions.TrimEntries).Select(p => p.Split('=', 2)).Where(p => p.Length == 2).ToList();
        var time = parts.FirstOrDefault(p => p[0] == "t")?[1];
        if (!long.TryParse(time, NumberStyles.None, CultureInfo.InvariantCulture, out var sent)) return false;
        if (Math.Abs(DateTimeOffset.UtcNow.ToUnixTimeSeconds() - sent) > 300) return false;

        byte[] signed = [.. Encoding.UTF8.GetBytes($"{time}."), .. rawBody];
        return secrets.Where(s => !string.IsNullOrEmpty(s)).Any(secret =>
        {
            var expected = Encoding.UTF8.GetBytes(Convert.ToHexStringLower(HMACSHA256.HashData(Encoding.UTF8.GetBytes(secret!), signed)));
            return parts.Any(p => p[0] == "v1" && CryptographicOperations.FixedTimeEquals(expected, Encoding.UTF8.GetBytes(p[1])));
        });
    }
}
