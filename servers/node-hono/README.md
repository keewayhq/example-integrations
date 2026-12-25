# Keeway with Hono (TypeScript)

A small shop server: it creates the checkout, checks the webhook and marks the order paid. Start reading at `server.ts`.

It uses the server kit from `@keeway/js/server`. Orders live in memory. Use your database.

## Run it

```sh
cp .env.example .env
```

Put your test key and webhook secret in `.env`, then:

```sh
npm install
npm start
```

Open http://localhost:4242. It shows the page from [`clients/html`](../../clients/html).

See the [main README](../../README.md) for keys, webhooks on your computer and test payments.
