import { randomUUID } from "node:crypto";
import Koa from "koa";
import Router from "@koa/router";
import serve from "koa-static";
import { json, text } from "node:stream/consumers";
import { createKeeway, verifyWebhook, WebhookSignatureError } from "@keeway/js/server";

const { PORT = "4242", APP_URL = `http://localhost:${PORT}`, CLIENT_DIR = "../../clients/html" } = process.env;

const keeway = createKeeway({
  secretKey: process.env.KEEWAY_SECRET_KEY,
  apiUrl: process.env.KEEWAY_API_URL, // leave unset, for our tests only
});

// Prices live on the server. Amounts are text, never floats.
const products = [
  { id: "tote", name: "Ankara tote bag", amount: "18500.00", currency: "NGN" },
  { id: "mug", name: "Enamel mug", amount: "12.50", currency: "USD" },
];

// Use your database here.
const orders = new Map();

function markPaid(order) {
  if (order.status === "paid") return; // webhooks can repeat
  order.status = "paid";
  console.log(`Order ${order.reference} is paid. Ship it.`);
}

const app = new Koa();
const router = new Router();

router.post("/webhooks/keeway", async (ctx) => {
  let event;
  try {
    // The signature covers the raw body, so read it as text.
    event = await verifyWebhook(await text(ctx.req), ctx.get("Keeway-Signature"), [
      process.env.KEEWAY_WEBHOOK_SECRET ?? "",
      process.env.KEEWAY_WEBHOOK_SECRET_OLD ?? "",
    ]);
  } catch (err) {
    if (!(err instanceof WebhookSignatureError)) throw err;
    ctx.status = 400;
    ctx.body = { error: "Bad signature" };
    return;
  }
  if (event.type === "checkout.session.paid") {
    const order = orders.get(event.data.reference);
    if (order) markPaid(order);
  }
  ctx.body = { received: true };
});

router.get("/api/products", (ctx) => {
  ctx.body = { publishableKey: process.env.KEEWAY_PUBLISHABLE_KEY, products };
});

router.post("/api/checkout", async (ctx) => {
  const { productId } = await json(ctx.req);
  const product = products.find((p) => p.id === productId);
  if (!product) {
    ctx.status = 404;
    ctx.body = { error: "Unknown product" };
    return;
  }

  const reference = `ORD-${randomUUID().slice(-12)}`;
  const session = await keeway.checkout.sessions.create(
    {
      amount: product.amount,
      currency: product.currency,
      reference,
      description: product.name,
      success_url: `${APP_URL}/?order=${reference}`,
      cancel_url: APP_URL,
    },
    { idempotencyKey: reference },
  );
  orders.set(reference, { reference, sessionId: session.id, status: "pending" });
  ctx.status = 201;
  ctx.body = { clientSecret: session.client_secret, reference };
});

router.get("/api/orders/:reference", async (ctx) => {
  const order = orders.get(ctx.params.reference);
  if (!order) {
    ctx.status = 404;
    ctx.body = { error: "Unknown order" };
    return;
  }
  // The webhook may still be on its way, so ask Keeway.
  if (order.status !== "paid") {
    const session = await keeway.checkout.sessions.retrieve(order.sessionId);
    if (session.status === "paid") markPaid(order);
  }
  ctx.body = { reference: order.reference, status: order.status };
});

app.use(async (ctx, next) => {
  try {
    await next();
  } catch (err) {
    console.error(err);
    ctx.status = 502;
    ctx.body = { error: "Could not reach Keeway. Try again." };
  }
});
app.use(router.routes());
app.use(serve(CLIENT_DIR));

app.listen(Number(PORT), () => console.log(`Open ${APP_URL}`));
