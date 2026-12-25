import { randomUUID } from "node:crypto";
import express from "express";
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

const app = express();

// Must come before express.json(): the signature covers the raw body.
app.post("/webhooks/keeway", express.raw({ type: "application/json" }), async (req, res) => {
  let event;
  try {
    event = await verifyWebhook(req.body.toString("utf8"), req.get("Keeway-Signature"), [
      process.env.KEEWAY_WEBHOOK_SECRET ?? "",
      process.env.KEEWAY_WEBHOOK_SECRET_OLD ?? "",
    ]);
  } catch (err) {
    if (!(err instanceof WebhookSignatureError)) throw err;
    return res.status(400).json({ error: "Bad signature" });
  }
  if (event.type === "checkout.session.paid") {
    const order = orders.get(event.data.reference);
    if (order) markPaid(order);
  }
  res.json({ received: true });
});

app.use(express.json());

app.get("/api/products", (req, res) => res.json({ publishableKey: process.env.KEEWAY_PUBLISHABLE_KEY, products }));

app.post("/api/checkout", async (req, res) => {
  const product = products.find((p) => p.id === req.body?.productId);
  if (!product) return res.status(404).json({ error: "Unknown product" });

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
  res.status(201).json({ clientSecret: session.client_secret, reference });
});

app.get("/api/orders/:reference", async (req, res) => {
  const order = orders.get(req.params.reference);
  if (!order) return res.status(404).json({ error: "Unknown order" });
  // The webhook may still be on its way, so ask Keeway.
  if (order.status !== "paid") {
    const session = await keeway.checkout.sessions.retrieve(order.sessionId);
    if (session.status === "paid") markPaid(order);
  }
  res.json({ reference: order.reference, status: order.status });
});

app.use(express.static(CLIENT_DIR));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(502).json({ error: "Could not reach Keeway. Try again." });
});

app.listen(Number(PORT), () => console.log(`Open ${APP_URL}`));
