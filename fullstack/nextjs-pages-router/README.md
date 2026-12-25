# Keeway with Next.js, Pages Router

The shop page, the checkout route and the webhook route in one app. Start reading at `lib/shop.ts`, `pages/api` and `components`.

The button is `KeewayButton` from `@keeway/js/react`. Don't write the `<keeway-button>` tag yourself here: React skips functions and events on tags that came from the server, so it would stay disabled. The webhook route turns the body parser off, because the signature covers the raw body.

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
