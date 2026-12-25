<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Log;

class Order extends Model
{
    protected $fillable = ['reference', 'session_id'];

    protected $attributes = ['status' => 'pending'];

    public static function markPaid(string $reference): void
    {
        // Changes one row the first time and none after that, so repeats are safe.
        if (static::where('reference', $reference)->where('status', 'pending')->update(['status' => 'paid'])) {
            Log::info("Order $reference is paid. Ship it.");
        }
    }
}
