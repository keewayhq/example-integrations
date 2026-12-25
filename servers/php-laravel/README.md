# Keeway with Laravel

A small shop server: it creates the checkout, checks the webhook and marks the order paid. Start reading at `app/Http/Controllers/ShopController.php` and `KeewayWebhookController.php`.

There is no Keeway package for this language yet, so [`app/Services/Keeway.php`](app/Services/Keeway.php) is a small client: create and read a checkout, and check a webhook. Copy it into your own project. Orders live in SQLite.

## Run it

```sh
cp .env.example .env
```

Put your test key and webhook secret in `.env`, then:

```sh
composer install
php artisan key:generate
touch database/database.sqlite
php artisan migrate
php artisan serve --port 4242
```

Open http://localhost:4242. It shows the page from [`clients/html`](../../clients/html).

See the [main README](../../README.md) for keys, webhooks on your computer and test payments.
