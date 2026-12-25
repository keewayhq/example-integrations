<?php

declare(strict_types=1);

require __DIR__ . '/keeway.php';

const PRODUCTS = [
    // Prices live on the server. Amounts are text, never floats.
    ['id' => 'tote', 'name' => 'Ankara tote bag', 'amount' => '18500.00', 'currency' => 'NGN'],
    ['id' => 'mug', 'name' => 'Enamel mug', 'amount' => '12.50', 'currency' => 'USD'],
];

$appUrl = getenv('APP_URL') ?: 'http://localhost:4242';
$clientDir = getenv('CLIENT_DIR') ?: __DIR__ . '/../../clients/html';

// Use your own database here.
$db = new PDO('sqlite:' . __DIR__ . '/shop.sqlite3');
$db->exec("CREATE TABLE IF NOT EXISTS orders (reference TEXT PRIMARY KEY, session_id TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending')");

function answer(int $status, array $body): never
{
    http_response_code($status);
    header('Content-Type: application/json');
    echo json_encode($body, JSON_THROW_ON_ERROR);
    exit;
}

function mark_paid(PDO $db, string $reference): void
{
    // Changes one row the first time and none after that, so repeats are safe.
    $update = $db->prepare("UPDATE orders SET status = 'paid' WHERE reference = ? AND status = 'pending'");
    $update->execute([$reference]);
    if ($update->rowCount() === 1) {
        error_log("Order $reference is paid. Ship it.");
    }
}

function webhook(PDO $db): never
{
    $secrets = [getenv('KEEWAY_WEBHOOK_SECRET'), getenv('KEEWAY_WEBHOOK_SECRET_OLD')];
    try {
        // The signature covers the raw body, so read it before anything else does.
        $event = keeway_verify_webhook(file_get_contents('php://input'), $_SERVER['HTTP_KEEWAY_SIGNATURE'] ?? '', $secrets);
    } catch (InvalidArgumentException) {
        answer(400, ['error' => 'Bad signature']);
    }
    if ($event['type'] === 'checkout.session.paid') {
        mark_paid($db, $event['data']['reference']);
    }
    answer(200, ['received' => true]);
}

function checkout(PDO $db, string $appUrl): never
{
    $productId = json_decode(file_get_contents('php://input'), true)['productId'] ?? null;
    $product = array_column(PRODUCTS, null, 'id')[$productId] ?? null;
    if ($product === null) {
        answer(404, ['error' => 'Unknown product']);
    }
    $reference = 'ORD-' . bin2hex(random_bytes(6));
    $session = keeway_request('POST', '/v1/checkout/sessions', [
        'amount' => $product['amount'],
        'currency' => $product['currency'],
        'reference' => $reference,
        'description' => $product['name'],
        'success_url' => "$appUrl/?order=$reference",
        'cancel_url' => $appUrl,
    ], idempotencyKey: $reference);
    $db->prepare('INSERT INTO orders (reference, session_id) VALUES (?, ?)')->execute([$reference, $session['id']]);
    answer(201, ['clientSecret' => $session['client_secret'], 'reference' => $reference]);
}

function order_status(PDO $db, string $reference): never
{
    $find = $db->prepare('SELECT session_id, status FROM orders WHERE reference = ?');
    $find->execute([$reference]);
    $order = $find->fetch(PDO::FETCH_ASSOC);
    if ($order === false) {
        answer(404, ['error' => 'Unknown order']);
    }
    // The webhook may still be on its way, so ask Keeway.
    if ($order['status'] !== 'paid') {
        $session = keeway_request('GET', '/v1/checkout/sessions/' . rawurlencode($order['session_id']));
        if ($session['status'] === 'paid') {
            mark_paid($db, $reference);
            $order['status'] = 'paid';
        }
    }
    answer(200, ['reference' => $reference, 'status' => $order['status']]);
}

$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
try {
    match (true) {
        $_SERVER['REQUEST_METHOD'] === 'POST' && $path === '/webhooks/keeway' => webhook($db),
        $_SERVER['REQUEST_METHOD'] === 'POST' && $path === '/api/checkout' => checkout($db, $appUrl),
        $path === '/api/products' => answer(200, ['publishableKey' => getenv('KEEWAY_PUBLISHABLE_KEY'), 'products' => PRODUCTS]),
        str_starts_with($path, '/api/orders/') => order_status($db, rawurldecode(substr($path, strlen('/api/orders/')))),
        default => null,
    };
} catch (KeewayError $err) {
    error_log('Keeway: ' . $err->getMessage());
    answer(502, ['error' => 'Could not reach Keeway. Try again.']);
}

// The page itself. In production your web server does this.
$types = ['html' => 'text/html; charset=utf-8', 'js' => 'text/javascript', 'css' => 'text/css'];
$root = realpath($clientDir);
$file = realpath($root . ($path === '/' ? '/index.html' : $path));
$type = $file === false ? null : $types[pathinfo($file, PATHINFO_EXTENSION)] ?? null;
if ($type === null || !str_starts_with($file, $root . DIRECTORY_SEPARATOR)) {
    answer(404, ['error' => 'Not found']);
}
header("Content-Type: $type");
readfile($file);
