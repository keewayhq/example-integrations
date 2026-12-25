package shop;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClientException;
import tools.jackson.databind.json.JsonMapper;

@RestController
public class ShopController {
    private static final Logger log = LoggerFactory.getLogger(ShopController.class);

    record Product(String id, String name, String amount, String currency) {}

    record Order(String sessionId, boolean paid) {}

    record CheckoutRequest(String productId) {}

    // Prices live on the server. Amounts are text, never doubles.
    private static final List<Product> PRODUCTS = List.of(
            new Product("tote", "Ankara tote bag", "18500.00", "NGN"),
            new Product("mug", "Enamel mug", "12.50", "USD"));

    // Use your database here.
    private final Map<String, Order> orders = new ConcurrentHashMap<>();

    private final Keeway keeway;
    private final JsonMapper json;
    private final String appUrl;
    private final String publishableKey;

    ShopController(
            Keeway keeway,
            JsonMapper json,
            @Value("${app.url}") String appUrl,
            @Value("${keeway.publishable-key}") String publishableKey) {
        this.keeway = keeway;
        this.json = json;
        this.appUrl = appUrl;
        this.publishableKey = publishableKey;
    }

    @GetMapping("/api/products")
    Map<String, ?> products() {
        return Map.of("publishableKey", publishableKey, "products", PRODUCTS);
    }

    @PostMapping("/api/checkout")
    ResponseEntity<Map<String, String>> checkout(@RequestBody CheckoutRequest body) {
        var product = PRODUCTS.stream().filter(p -> p.id().equals(body.productId())).findFirst().orElse(null);
        if (product == null) return fail(404, "Unknown product");

        var reference = "ORD-" + UUID.randomUUID().toString().substring(24);
        var session = keeway.createSession(
                new Keeway.SessionParams(
                        product.amount(), product.currency(), reference, product.name(), appUrl + "/?order=" + reference, appUrl),
                reference);
        orders.put(reference, new Order(session.id(), false));
        return ResponseEntity.status(201).body(Map.of("clientSecret", session.clientSecret(), "reference", reference));
    }

    @GetMapping("/api/orders/{reference}")
    ResponseEntity<Map<String, String>> order(@PathVariable String reference) {
        var order = orders.get(reference);
        if (order == null) return fail(404, "Unknown order");
        // The webhook may still be on its way, so ask Keeway.
        if (!order.paid() && keeway.retrieveSession(order.sessionId()).status().equals("paid")) markPaid(reference);
        return ResponseEntity.ok(Map.of("reference", reference, "status", orders.get(reference).paid() ? "paid" : "pending"));
    }

    // The signature covers the raw body, so take the bytes and not a parsed object.
    @PostMapping("/webhooks/keeway")
    ResponseEntity<?> webhook(
            @RequestBody byte[] raw, @RequestHeader(name = "Keeway-Signature", defaultValue = "") String signature) {
        if (!keeway.isSigned(raw, signature)) return fail(400, "Bad signature");
        var event = json.readTree(raw);
        if (event.path("type").asString().equals("checkout.session.paid")) {
            markPaid(event.path("data").path("reference").asString());
        }
        return ResponseEntity.ok(Map.of("received", true));
    }

    @ExceptionHandler(RestClientException.class)
    ResponseEntity<Map<String, String>> keewayFailed(RestClientException e) {
        log.error("Keeway: {}", e.getMessage());
        return fail(502, "Could not reach Keeway. Try again.");
    }

    private void markPaid(String reference) {
        orders.computeIfPresent(reference, (ref, order) -> {
            if (order.paid()) return order; // webhooks can repeat
            log.info("Order {} is paid. Ship it.", ref);
            return new Order(order.sessionId(), true);
        });
    }

    private static ResponseEntity<Map<String, String>> fail(int status, String message) {
        return ResponseEntity.status(status).body(Map.of("error", message));
    }
}
