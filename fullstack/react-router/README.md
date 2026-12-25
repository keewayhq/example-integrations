# Keeway with React Router

The shop page, the checkout route and the webhook route in one app. Start reading at `app/shop.server.ts`, `app/storefront.tsx` and `app/routes`.

React does not hand a function to a web component on a page that was rendered on the server, so `<keeway-button>` would stay disabled. This sample draws it with `button()` in an effect instead.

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
