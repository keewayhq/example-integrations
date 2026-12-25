<?php

namespace App\Services;

use Illuminate\Http\Client\HttpClientException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Http;

/** Talks to the Keeway API and checks webhooks. Copy it into your project. */
class Keeway
{
    /** Amounts are text, like "18500.00". Never a float. */
    public function createSession(array $params, string $idempotencyKey): array
    {
        return $this->send(fn (PendingRequest $http) => $http
            ->withHeader('Idempotency-Key', $idempotencyKey)
            ->post('/v1/checkout/sessions', $params));
    }

    public function retrieveSession(string $id): array
    {
        return $this->send(fn (PendingRequest $http) => $http->get('/v1/checkout/sessions/'.rawurlencode($id)));
    }

    /** True only if Keeway signed this exact body with one of the secrets. */
    public function isSigned(string $rawBody, ?string $header, int $tolerance = 300): bool
    {
        $parts = collect(explode(',', $header ?? ''))->map(fn ($part) => explode('=', trim($part), 2) + ['', '']);
        $time = $parts->firstWhere(0, 't')[1] ?? '';
        if (! ctype_digit($time) || abs(time() - (int) $time) > $tolerance) {
            return false;
        }
        $expected = collect(config('services.keeway.webhook_secrets'))->filter()
            ->map(fn ($secret) => hash_hmac('sha256', "$time.$rawBody", $secret));

        return $parts->where(0, 'v1')->contains(
            fn ($part) => $expected->contains(fn ($good) => hash_equals($good, $part[1]))
        );
    }

    private function send(callable $request): array
    {
        try {
            return $request(Http::baseUrl(config('services.keeway.url'))
                ->withToken(config('services.keeway.secret_key'))
                ->acceptJson()
                ->timeout(15)
                ->throw())->json();
        } catch (HttpClientException $e) {
            throw new KeewayException($e->getMessage(), previous: $e);
        }
    }
}
