# Keeway with Rust with Axum

A small shop server: it creates the checkout, checks the webhook and marks the order paid. Start reading at `src/main.rs`.

There is no Keeway package for this language yet, so [`src/keeway.rs`](src/keeway.rs) is a small client: create and read a checkout, and check a webhook. Copy it into your own project. Orders live in memory. Use your database.

## Run it

```sh
cp .env.example .env
```

Put your test key and webhook secret in `.env`, then:

```sh
set -a && . ./.env && set +a
cargo run
```

Open http://localhost:4242. It shows the page from [`clients/html`](../../clients/html).

See the [main README](../../README.md) for keys, webhooks on your computer and test payments.
