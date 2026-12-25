<?php
// Talks to the Keeway API and checks webhooks. Copy it into your project.

declare(strict_types=1);

final class KeewayError extends RuntimeException
{
}

function keeway_request(string $method, string $path, ?array $body = null, ?string $idempotencyKey = null): array
{
    $headers = ['Authorization: Bearer ' . getenv('KEEWAY_SECRET_KEY'), 'Accept: application/json'];
    if ($idempotencyKey !== null) {
        $headers[] = "Idempotency-Key: $idempotencyKey";
    }
    $curl = curl_init((getenv('KEEWAY_API_URL') ?: 'https://api.keeway.io') . $path);
    curl_setopt_array($curl, [CURLOPT_CUSTOMREQUEST => $method, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15]);
    if ($body !== null) {
        $headers[] = 'Content-Type: application/json';
        curl_setopt($curl, CURLOPT_POSTFIELDS, json_encode($body, JSON_THROW_ON_ERROR));
    }
    curl_setopt($curl, CURLOPT_HTTPHEADER, $headers);
    $raw = curl_exec($curl);
    $status = curl_getinfo($curl, CURLINFO_RESPONSE_CODE);
    $answer = is_string($raw) ? json_decode($raw, true) : null;
    if ($status < 200 || $status > 299 || !is_array($answer)) {
        throw new KeewayError($answer['error']['message'] ?? (curl_error($curl) ?: "Keeway answered $status"), $status);
    }
    return $answer;
}

/** Throws unless Keeway signed this exact body with one of the secrets. Returns the event. */
function keeway_verify_webhook(string $rawBody, string $header, array $secrets, int $tolerance = 300): array
{
    $time = '';
    $signatures = [];
    foreach (explode(',', $header) as $part) {
        [$name, $value] = explode('=', trim($part), 2) + ['', ''];
        if ($name === 't') {
            $time = $value;
        } elseif ($name === 'v1') {
            $signatures[] = $value;
        }
    }
    if (ctype_digit($time) && abs(time() - (int) $time) <= $tolerance) {
        foreach (array_filter($secrets) as $secret) {
            $expected = hash_hmac('sha256', "$time.$rawBody", $secret);
            foreach ($signatures as $signature) {
                if (hash_equals($expected, $signature)) {
                    return json_decode($rawBody, true, flags: JSON_THROW_ON_ERROR);
                }
            }
        }
    }
    throw new InvalidArgumentException('Bad signature');
}
