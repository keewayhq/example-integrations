import { randomUUID } from "node:crypto";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { createKeeway, verifyWebhook, WebhookSignatureError, type KeewayEvent } from "@keeway/js/server";

const { PORT = "4242", APP_URL = `http://localhost:${PORT}`, CLIENT_DIR = "../../clients/html" } = process.env;

const keeway = createKeeway({
  secretKey: process.env.KEEWAY_SECRET_KEY!,
  apiUrl: process.env.KEEWAY_API_URL, // leave unset, for our tests only
});

// Prices live on the server. Amounts are text, never floats.
const products = [
  { id: "tote", name: "Ankara tote bag", amount: "18500.00", currency: "NGN" },
  { id: "mug", name: "Enamel mug", amount: "12.50", currency: "USD" },
] as const;

interface Order {
  reference: string;
  sessionId: string;
  status: "pending" | "paid";
}

// Use your database here.
const orders = new Map<string, Order>();

function markPaid(order: Order) {
  if (order.status === "paid") return; // webhooks can repeat
  order.status = "paid";
  console.log(`Order ${order.reference} is paid. Ship it.`);
}

const app = new Hono();

app.post("/webhooks/keeway", async (c) => {
  let event: KeewayEvent;
  try {
    // The signature covers the raw body, so read it as text.
    event = await verifyWebhook(await c.req.text(), c.req.header("Keeway-Signature"), [
      process.env.KEEWAY_WEBHOOK_SECRET ?? "",
      process.env.KEEWAY_WEBHOOK_SECRET_OLD ?? "",
    ]);
  } catch (err) {
    if (!(err instanceof WebhookSignatureError)) throw err;
    return c.json({ error: "Bad signature" }, 400);
  }
  if (event.type === "checkout.session.paid") {
    const order = orders.get(event.data.reference);
    if (order) markPaid(order);
  }
  return c.json({ received: true });
});

app.get("/api/products", (c) => c.json({ publishableKey: process.env.KEEWAY_PUBLISHABLE_KEY, products }));

app.post("/api/checkout", async (c) => {
  const { productId } = await c.req.json<{ productId?: string }>();
  const product = products.find((p) => p.id === productId);
  if (!product) return c.json({ error: "Unknown product" }, 404);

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
  return c.json({ clientSecret: session.client_secret, reference }, 201);
});

app.get("/api/orders/:reference", async (c) => {
  const order = orders.get(c.req.param("reference"));
  if (!order) return c.json({ error: "Unknown order" }, 404);
  // The webhook may still be on its way, so ask Keeway.
  if (order.status !== "paid") {
    const session = await keeway.checkout.sessions.retrieve(order.sessionId);
    if (session.status === "paid") markPaid(order);
  }
  return c.json({ reference: order.reference, status: order.status });
});

app.use("*", serveStatic({ root: CLIENT_DIR }));

app.onError((err, c) => {
  console.error(err);
  return c.json({ error: "Could not reach Keeway. Try again." }, 502);
});

serve({ fetch: app.fetch, port: Number(PORT) }, () => console.log(`Open ${APP_URL}`));
