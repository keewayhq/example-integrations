using System.Collections.Concurrent;
using System.Text.Json;
using Microsoft.Extensions.FileProviders;
using Shop;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddHttpClient<Keeway>();
var app = builder.Build();

var port = app.Configuration["PORT"] ?? "4242";
var appUrl = app.Configuration["APP_URL"] ?? $"http://localhost:{port}";

// Prices live on the server. Amounts are text, never doubles.
Product[] products =
[
    new("tote", "Ankara tote bag", "18500.00", "NGN"),
    new("mug", "Enamel mug", "12.50", "USD"),
];

// Use your database here.
var orders = new ConcurrentDictionary<string, Order>();

void MarkPaid(string reference)
{
    // Only the first change from pending counts, because webhooks can repeat.
    if (orders.TryGetValue(reference, out var order) && order.Status == "pending"
        && orders.TryUpdate(reference, order with { Status = "paid" }, order))
        app.Logger.LogInformation("Order {Reference} is paid. Ship it.", reference);
}

app.Use(async (context, next) =>
{
    try
    {
        await next();
    }
    catch (KeewayException e)
    {
        app.Logger.LogError("Keeway: {Message}", e.Message);
        context.Response.StatusCode = 502;
        await context.Response.WriteAsJsonAsync(new { error = "Could not reach Keeway. Try again." });
    }
});

app.MapGet("/api/products", () => new { publishableKey = app.Configuration["KEEWAY_PUBLISHABLE_KEY"], products });

app.MapPost("/api/checkout", async (CheckoutRequest body, Keeway keeway) =>
{
    var product = products.FirstOrDefault(p => p.Id == body.ProductId);
    if (product is null) return Results.Json(new { error = "Unknown product" }, statusCode: 404);

    var reference = $"ORD-{Guid.NewGuid().ToString()[24..]}";
    var session = await keeway.CreateSession(
        new SessionParams(product.Amount, product.Currency, reference, product.Name, $"{appUrl}/?order={reference}", appUrl),
        idempotencyKey: reference);
    orders[reference] = new Order(session.Id, "pending");
    return Results.Json(new { clientSecret = session.ClientSecret, reference }, statusCode: 201);
});

app.MapGet("/api/orders/{reference}", async (string reference, Keeway keeway) =>
{
    if (!orders.TryGetValue(reference, out var order)) return Results.Json(new { error = "Unknown order" }, statusCode: 404);
    // The webhook may still be on its way, so ask Keeway.
    if (order.Status != "paid" && (await keeway.RetrieveSession(order.SessionId)).Status == "paid") MarkPaid(reference);
    return Results.Json(new { reference, status = orders[reference].Status });
});

app.MapPost("/webhooks/keeway", async (HttpRequest request, IConfiguration config) =>
{
    // The signature covers the raw body, so read the bytes first.
    using var buffer = new MemoryStream();
    await request.Body.CopyToAsync(buffer);
    var raw = buffer.ToArray();
    if (!Keeway.IsSigned(raw, request.Headers["Keeway-Signature"], config["KEEWAY_WEBHOOK_SECRET"], config["KEEWAY_WEBHOOK_SECRET_OLD"]))
        return Results.Json(new { error = "Bad signature" }, statusCode: 400);

    using var json = JsonDocument.Parse(raw);
    var e = json.RootElement;
    if (e.GetProperty("type").GetString() == "checkout.session.paid")
        MarkPaid(e.GetProperty("data").GetProperty("reference").GetString()!);
    return Results.Json(new { received = true });
});

var client = new PhysicalFileProvider(Path.GetFullPath(app.Configuration["CLIENT_DIR"] ?? "../../clients/html"));
app.UseFileServer(new FileServerOptions { FileProvider = client });

app.Run($"http://0.0.0.0:{port}");

record Product(string Id, string Name, string Amount, string Currency);
record Order(string SessionId, string Status);
record CheckoutRequest(string? ProductId);
