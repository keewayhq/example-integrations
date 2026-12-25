import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import Fastify from "fastify";
import fastifyStatic from "@fastify/static";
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

const app = Fastify({ logger: { level: "warn" } });

// A scope of its own: here the body stays raw, because the signature covers it.
app.register(async (hooks) => {
  hooks.removeContentTypeParser("application/json");
  hooks.addContentTypeParser("application/json", { parseAs: "string" }, (req, body, done) => done(null, body));

  hooks.post("/webhooks/keeway", async (req, reply) => {
    let event;
    try {
      event = await verifyWebhook(req.body, req.headers["keeway-signature"], [
        process.env.KEEWAY_WEBHOOK_SECRET ?? "",
        process.env.KEEWAY_WEBHOOK_SECRET_OLD ?? "",
      ]);
    } catch (err) {
      if (!(err instanceof WebhookSignatureError)) throw err;
      return reply.code(400).send({ error: "Bad signature" });
    }
    if (event.type === "checkout.session.paid") {
      const order = orders.get(event.data.reference);
      if (order) markPaid(order);
    }
    return { received: true };
  });
});

app.get("/api/products", async () => ({ publishableKey: process.env.KEEWAY_PUBLISHABLE_KEY, products }));

app.post("/api/checkout", async (req, reply) => {
  const product = products.find((p) => p.id === req.body?.productId);
  if (!product) return reply.code(404).send({ error: "Unknown product" });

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
  return reply.code(201).send({ clientSecret: session.client_secret, reference });
});

app.get("/api/orders/:reference", async (req, reply) => {
  const order = orders.get(req.params.reference);
  if (!order) return reply.code(404).send({ error: "Unknown order" });
  // The webhook may still be on its way, so ask Keeway.
  if (order.status !== "paid") {
    const session = await keeway.checkout.sessions.retrieve(order.sessionId);
    if (session.status === "paid") markPaid(order);
  }
  return { reference: order.reference, status: order.status };
});

app.register(fastifyStatic, { root: resolve(CLIENT_DIR) });

app.setErrorHandler((err, req, reply) => {
  req.log.error(err);
  reply.code(502).send({ error: "Could not reach Keeway. Try again." });
});

await app.listen({ port: Number(PORT), host: "0.0.0.0" });
console.log(`Open ${APP_URL}`);
