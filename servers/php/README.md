# Keeway with Plain PHP

A small shop server: it creates the checkout, checks the webhook and marks the order paid. Start reading at `index.php`.

There is no Keeway package for this language yet, so [`keeway.php`](keeway.php) is a small client: create and read a checkout, and check a webhook. Copy it into your own project. Orders live in SQLite.

## Run it

```sh
cp .env.example .env
```

Put your test key and webhook secret in `.env`, then:

```sh
set -a && . ./.env && set +a
php -S localhost:4242 index.php
```

Open http://localhost:4242. It shows the page from [`clients/html`](../../clients/html).

See the [main README](../../README.md) for keys, webhooks on your computer and test payments.
