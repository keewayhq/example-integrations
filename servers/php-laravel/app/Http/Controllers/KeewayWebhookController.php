<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Services\Keeway;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class KeewayWebhookController
{
    public function __invoke(Request $request, Keeway $keeway): JsonResponse
    {
        // The signature covers the raw body, so use getContent() and not the parsed input.
        if (! $keeway->isSigned($request->getContent(), $request->header('Keeway-Signature'))) {
            return response()->json(['error' => 'Bad signature'], 400);
        }
        if ($request->json('type') === 'checkout.session.paid') {
            Order::markPaid($request->json('data.reference'));
        }

        return response()->json(['received' => true]);
    }
}
