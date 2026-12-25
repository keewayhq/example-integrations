# Keeway sample integrations

Working samples of taking payments with [Keeway](https://keeway.io). Each one is a small shop with two products that you can run on your computer in test mode, so no real money moves. Copy what you need.

## Pick a sample

### Web and server in one app

- [Next.js, App Router](fullstack/nextjs-app-router)
- [Next.js, Pages Router](fullstack/nextjs-pages-router)
- [React Router](fullstack/react-router)
- [Nuxt](fullstack/nuxt)
- [SvelteKit](fullstack/sveltekit)
- [Astro](fullstack/astro)

### Servers

Every server has the same routes, so any of them works with any page and app below.

| Language | Sample |
| --- | --- |
| Node.js | [Express](servers/node-express) |
| Node.js | [Fastify](servers/node-fastify) |
| Node.js | [Koa](servers/node-koa) |
| Node.js | [Hono (TypeScript)](servers/node-hono) |
| Node.js | [NestJS](servers/node-nestjs) |
| Bun | [Bun](servers/bun) |
| Deno | [Deno](servers/deno) |
| Cloudflare | [Cloudflare Workers](servers/cloudflare-workers) |
| Python | [Flask](servers/python-flask) |
| Python | [FastAPI](servers/python-fastapi) |
| Python | [Django](servers/python-django) |
| PHP | [Plain PHP](servers/php) |
| PHP | [Laravel](servers/php-laravel) |
| Ruby | [Sinatra](servers/ruby-sinatra) |
| Ruby | [Rails](servers/ruby-rails) |
| Go | [Go, standard library only](servers/go) |
| Java | [Spring Boot](servers/java-spring-boot) |
| C# | [ASP.NET Core](servers/dotnet) |
| Rust | [Rust with Axum](servers/rust-axum) |

### Web pages

| Sample | What it shows |
| --- | --- |
| [html](clients/html) | The script tag and `<keeway-button>` |
| [html-redirect](clients/html-redirect) | No pop up: the button sends the customer to pay.keeway.io, and they come back to your page |
| [jquery](clients/jquery) | The script tag and `Keeway.button()` |
| [alpine](clients/alpine) | The script tag and Alpine directives |
| [button-styles](clients/button-styles) | All themes, shapes, sizes and texts of the button on one page |
| [vanilla-ts](clients/vanilla-ts) | Your own button and `openCheckout()` from `@keeway/js`, in TypeScript |
| [react](clients/react) | `<keeway-button>` in a React app that runs in the browser |
| [preact](clients/preact) | `<keeway-button>` in Preact |
| [vue](clients/vue) | `<keeway-button>` in a Vue component |
| [svelte](clients/svelte) | `<keeway-button>` in a Svelte component |
| [solid](clients/solid) | `<keeway-button>` in Solid |
| [lit](clients/lit) | `<keeway-button>` in a Lit element |
| [angular](clients/angular) | `<keeway-button>` in an Angular component |

### Mobile apps

- [Expo](mobile/expo)
- [React Native, without Expo](mobile/react-native-cli)

### Refunds, pay outs, top ups and more

[Recipes](recipes) are short scripts for the rest of the API, and for testing your own code.

## Get your keys

1. Sign in at [business.keeway.io](https://business.keeway.io) and open Developers.
2. Copy your two test keys: the secret key (`sk_test_`) and the publishable key (`pk_test_`).
3. Copy `.env.example` to `.env` in the sample and paste both keys there. Git ignores that file.

The publishable key is safe in a web page or an app, and the checkout does not open without it. Never put a secret key in a web page, an app or git.

## Get webhooks on your computer

Keeway can't reach `localhost`. Use a tunnel, for example:

```sh
npx cloudflared tunnel --url http://localhost:4242
```

Add the address it prints, plus `/webhooks/keeway`, as a webhook endpoint in Developers in test mode. Put its secret in `KEEWAY_WEBHOOK_SECRET`.

The samples also work before you do this: the shop asks Keeway about an order that is still open when the customer returns.

## Pay in test mode

With a test key you go through every step like a customer. The last step asks how the test should end. Pick "The exact amount arrives" to buy, or try one that goes wrong.

## How every sample works

1. The page sends only the product id to your server.
2. Your server looks up the price and creates a checkout. The order reference is also the idempotency key, so a retry never makes two.
3. Your server gives the page the `client_secret` of that checkout. The page opens it with your publishable key, and the customer pays.
4. Keeway sends a signed webhook. Your server checks the signature and marks the order paid.
5. The page asks your server if the order is paid, and shows that.

| Route | What it does |
| --- | --- |
| `GET /api/products` | Lists the products, with your publishable key (servers only) |
| `POST /api/checkout` | Creates the order and the checkout, returns `clientSecret` and `reference` |
| `GET /api/orders/:reference` | Says if the order is paid |
| `POST /webhooks/keeway` | Receives events from Keeway |

Things to keep when you copy the code:

- The price comes from your server, never from the browser.
- Give the client secret only to the customer who pays. Don't log it or put it in an address.
- Amounts are text like `"18500.00"`, never floats.
- Check the webhook signature on the raw body, before anything parses it.
- The same event can come twice. Handle it once.
- Ship after the webhook or your own check with Keeway. What the browser hears is not proof.
- A payment must match to the cent. If the customer sends less or more, the order is cancelled and all of the money goes back by itself. Only `exact` is a paid order.
- Set `KEEWAY_WEBHOOK_SECRET_OLD` while you change the webhook secret, so you miss nothing.

## Tests

Every server and full stack sample must pass the same tests, and the web shops buy something in a real browser. They run against a small stand-in for Keeway, so they need no keys. See [`testing`](testing).

## More

- [`@keeway/js`](https://www.npmjs.com/package/@keeway/js) for the web and for Node.js servers
- [`@keeway/react-native`](https://www.npmjs.com/package/@keeway/react-native) for mobile apps

MIT licensed.
