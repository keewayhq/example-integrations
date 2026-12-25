import { createKeeway, verifyWebhook, WebhookSignatureError, type KeewayEvent } from "@keeway/js/server";

interface Env {
  ORDERS: KVNamespace;
  APP_URL: string;
  KEEWAY_SECRET_KEY: string;
  KEEWAY_PUBLISHABLE_KEY: string;
  KEEWAY_WEBHOOK_SECRET: string;
  KEEWAY_WEBHOOK_SECRET_OLD?: string;
  KEEWAY_API_URL?: string; // leave unset, for our tests only
}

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

const json = (body: unknown, status = 200) => Response.json(body, { status });

const connect = (env: Env) => createKeeway({ secretKey: env.KEEWAY_SECRET_KEY, apiUrl: env.KEEWAY_API_URL });

async function markPaid(env: Env, order: Order) {
  if (order.status === "paid") return; // webhooks can repeat
  order.status = "paid";
  await env.ORDERS.put(order.reference, JSON.stringify(order));
  console.log(`Order ${order.reference} is paid. Ship it.`);
}

async function webhook(req: Request, env: Env): Promise<Response> {
  let event: KeewayEvent;
  try {
    // The signature covers the raw body, so read it as text.
    event = await verifyWebhook(await req.text(), req.headers.get("Keeway-Signature"), [
      env.KEEWAY_WEBHOOK_SECRET,
      env.KEEWAY_WEBHOOK_SECRET_OLD ?? "",
    ]);
  } catch (err) {
    if (!(err instanceof WebhookSignatureError)) throw err;
    return json({ error: "Bad signature" }, 400);
  }
  if (event.type === "checkout.session.paid") {
    const order = await env.ORDERS.get<Order>(event.data.reference, "json");
    if (order) await markPaid(env, order);
  }
  return json({ received: true });
}

async function checkout(req: Request, env: Env): Promise<Response> {
  const { productId } = await req.json<{ productId?: string }>();
  const product = products.find((p) => p.id === productId);
  if (!product) return json({ error: "Unknown product" }, 404);

  const reference = `ORD-${crypto.randomUUID().slice(-12)}`;
  const session = await connect(env).checkout.sessions.create(
    {
      amount: product.amount,
      currency: product.currency,
      reference,
      description: product.name,
      success_url: `${env.APP_URL}/?order=${reference}`,
      cancel_url: env.APP_URL,
    },
    { idempotencyKey: reference },
  );
  const order: Order = { reference, sessionId: session.id, status: "pending" };
  await env.ORDERS.put(reference, JSON.stringify(order));
  return json({ clientSecret: session.client_secret, reference }, 201);
}

async function orderStatus(reference: string, env: Env): Promise<Response> {
  const order = await env.ORDERS.get<Order>(reference, "json");
  if (!order) return json({ error: "Unknown order" }, 404);
  // The webhook may still be on its way, so ask Keeway.
  if (order.status !== "paid") {
    const session = await connect(env).checkout.sessions.retrieve(order.sessionId);
    if (session.status === "paid") await markPaid(env, order);
  }
  return json({ reference: order.reference, status: order.status });
}

// Files in clients/html are served before this runs, see wrangler.jsonc.
export default {
  async fetch(req, env) {
    const { pathname } = new URL(req.url);
    try {
      if (req.method === "POST" && pathname === "/webhooks/keeway") return await webhook(req, env);
      if (req.method === "POST" && pathname === "/api/checkout") return await checkout(req, env);
      if (pathname === "/api/products") return json({ publishableKey: env.KEEWAY_PUBLISHABLE_KEY, products });
      if (pathname.startsWith("/api/orders/")) return await orderStatus(pathname.slice("/api/orders/".length), env);
    } catch (err) {
      console.error(err);
      return json({ error: "Could not reach Keeway. Try again." }, 502);
    }
    return new Response("Not found", { status: 404 });
  },
} satisfies ExportedHandler<Env>;
