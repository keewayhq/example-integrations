<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Services\Keeway;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class ShopController
{
    public function products(): JsonResponse
    {
        return response()->json(['publishableKey' => config('services.keeway.publishable_key'), 'products' => config('shop.products')]);
    }

    public function checkout(Request $request, Keeway $keeway): JsonResponse
    {
        $product = collect(config('shop.products'))->firstWhere('id', $request->json('productId'));
        if (! $product) {
            return response()->json(['error' => 'Unknown product'], 404);
        }

        $reference = 'ORD-'.bin2hex(random_bytes(6));
        $session = $keeway->createSession([
            'amount' => $product['amount'],
            'currency' => $product['currency'],
            'reference' => $reference,
            'description' => $product['name'],
            'success_url' => config('app.url')."/?order=$reference",
            'cancel_url' => config('app.url'),
        ], idempotencyKey: $reference);
        Order::create(['reference' => $reference, 'session_id' => $session['id']]);

        return response()->json(['clientSecret' => $session['client_secret'], 'reference' => $reference], 201);
    }

    public function order(string $reference, Keeway $keeway): JsonResponse
    {
        $order = Order::firstWhere('reference', $reference);
        if (! $order) {
            return response()->json(['error' => 'Unknown order'], 404);
        }
        // The webhook may still be on its way, so ask Keeway.
        if ($order->status !== 'paid' && $keeway->retrieveSession($order->session_id)['status'] === 'paid') {
            Order::markPaid($reference);
            $order->refresh();
        }

        return response()->json($order->only('reference', 'status'));
    }

    public function page(string $file = 'index.html'): BinaryFileResponse
    {
        $types = ['html' => 'text/html', 'js' => 'text/javascript', 'css' => 'text/css'];

        return response()->file(config('shop.client_dir')."/$file", ['Content-Type' => $types[Str::afterLast($file, '.')]]);
    }
}
