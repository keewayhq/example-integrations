<?php

return [
    'keeway' => [
        'secret_key' => env('KEEWAY_SECRET_KEY'),
        'publishable_key' => env('KEEWAY_PUBLISHABLE_KEY'),
        'webhook_secrets' => [env('KEEWAY_WEBHOOK_SECRET'), env('KEEWAY_WEBHOOK_SECRET_OLD')],
        'url' => env('KEEWAY_API_URL', 'https://api.keeway.io'), // leave unset, for our tests only
    ],
];
