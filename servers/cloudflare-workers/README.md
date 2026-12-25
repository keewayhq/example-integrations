# Keeway with Cloudflare Workers

A small shop server: it creates the checkout, checks the webhook and marks the order paid. Start reading at `worker.ts`.

It uses the server kit from `@keeway/js/server`. Orders live in Workers KV. Before you deploy, set your secrets with `npx wrangler secret put KEEWAY_SECRET_KEY` and `npx wrangler secret put KEEWAY_WEBHOOK_SECRET`.

## Run it

```sh
cp .env.example .dev.vars
```

Put your test key and webhook secret in `.dev.vars`, then:

```sh
npm install
npm start
```

Open http://localhost:4242. It shows the page from [`clients/html`](../../clients/html).

See the [main README](../../README.md) for keys, webhooks on your computer and test payments.
