# Keeway with Astro

The shop page, the checkout route and the webhook route in one app. Start reading at `src/lib/shop.ts` and `src/pages`.

Orders live in memory. Use your database.

## Run it

```sh
cp .env.example .env
```

Put your test key and webhook secret in `.env`, then:

```sh
npm install
npm run dev
```

Open http://localhost:4242.

See the [main README](../../README.md) for keys, webhooks on your computer and test payments.
