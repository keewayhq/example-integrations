# Keeway with Sinatra

A small shop server: it creates the checkout, checks the webhook and marks the order paid. Start reading at `app.rb`.

There is no Keeway package for this language yet, so [`keeway.rb`](keeway.rb) is a small client: create and read a checkout, and check a webhook. Copy it into your own project. Orders live in memory. Use your database.

## Run it

```sh
cp .env.example .env
```

Put your test key and webhook secret in `.env`, then:

```sh
bundle install
set -a && . ./.env && set +a
bundle exec ruby app.rb
```

Open http://localhost:4242. It shows the page from [`clients/html`](../../clients/html).

See the [main README](../../README.md) for keys, webhooks on your computer and test payments.
