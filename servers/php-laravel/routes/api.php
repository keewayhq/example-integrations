<?php

use App\Http\Controllers\KeewayWebhookController;
use App\Http\Controllers\ShopController;
use Illuminate\Support\Facades\Route;

Route::get('/api/products', [ShopController::class, 'products']);
Route::post('/api/checkout', [ShopController::class, 'checkout']);
Route::get('/api/orders/{reference}', [ShopController::class, 'order']);
Route::post('/webhooks/keeway', KeewayWebhookController::class);

// The sample page. Yours is a Blade view or your own front end.
Route::get('/{file?}', [ShopController::class, 'page'])->whereIn('file', ['index.html', 'shop.js', 'style.css']);
