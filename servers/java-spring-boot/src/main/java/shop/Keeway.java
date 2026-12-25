package shop;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.HexFormat;
import java.util.List;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

/** Talks to the Keeway API and checks webhooks. Copy it into your project. */
@Component
public class Keeway {
    /** Amounts are text, like "18500.00". Never a double. */
    public record SessionParams(
            String amount,
            String currency,
            String reference,
            String description,
            @JsonProperty("success_url") String successUrl,
            @JsonProperty("cancel_url") String cancelUrl) {}

    public record Session(String id, @JsonProperty("client_secret") String clientSecret, String status) {}

    private final RestClient http;
    private final List<String> webhookSecrets;

    Keeway(
            @Value("${keeway.api-url}") String apiUrl,
            @Value("${keeway.secret-key}") String secretKey,
            @Value("${keeway.webhook-secrets}") List<String> webhookSecrets) {
        var requests = new JdkClientHttpRequestFactory();
        requests.setReadTimeout(Duration.ofSeconds(15));
        this.http = RestClient.builder()
                .baseUrl(apiUrl)
                .requestFactory(requests)
                .defaultHeaders(headers -> headers.setBearerAuth(secretKey))
                .build();
        this.webhookSecrets = webhookSecrets.stream().filter(s -> !s.isBlank()).toList();
    }

    public Session createSession(SessionParams params, String idempotencyKey) {
        return http.post()
                .uri("/v1/checkout/sessions")
                .header("Idempotency-Key", idempotencyKey)
                .body(params)
                .retrieve()
                .body(Session.class);
    }

    public Session retrieveSession(String id) {
        return http.get().uri("/v1/checkout/sessions/{id}", id).retrieve().body(Session.class);
    }

    /** True only if Keeway signed this exact body with one of the secrets. */
    public boolean isSigned(byte[] rawBody, String header) {
        var parts = Arrays.stream(header.split(",")).map(part -> part.strip().split("=", 2)).filter(p -> p.length == 2).toList();
        var time = parts.stream().filter(p -> p[0].equals("t")).map(p -> p[1]).findFirst().orElse("");
        if (!time.matches("\\d{1,12}")) return false;
        if (Math.abs(Instant.now().getEpochSecond() - Long.parseLong(time)) > 300) return false;
        return webhookSecrets.stream().map(secret -> sign(secret, time, rawBody)).anyMatch(expected ->
                parts.stream().filter(p -> p[0].equals("v1")).anyMatch(p -> MessageDigest.isEqual(expected, p[1].getBytes(StandardCharsets.UTF_8))));
    }

    private static byte[] sign(String secret, String time, byte[] rawBody) {
        try {
            var mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            mac.update((time + ".").getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(mac.doFinal(rawBody)).getBytes(StandardCharsets.UTF_8);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }
}
