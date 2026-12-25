<?php

return [
    'client_dir' => env('CLIENT_DIR', base_path('../../clients/html')),

    // Prices live on the server. Amounts are text, never floats.
    'products' => [
        ['id' => 'tote', 'name' => 'Ankara tote bag', 'amount' => '18500.00', 'currency' => 'NGN'],
        ['id' => 'mug', 'name' => 'Enamel mug', 'amount' => '12.50', 'currency' => 'USD'],
    ],
];
