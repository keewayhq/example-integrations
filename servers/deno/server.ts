import { serveDir } from "@std/http/file-server";
import { createKeeway, verifyWebhook, WebhookSignatureError, type KeewayEvent } from "@keeway/js/server";

const port = Number(Deno.env.get("PORT") ?? "4242");
const appUrl = Deno.env.get("APP_URL") ?? `http://localhost:${port}`;
const clientDir = Deno.env.get("CLIENT_DIR") ?? "../../clients/html";

const keeway = createKeeway({
  secretKey: Deno.env.get("KEEWAY_SECRET_KEY")!,
  apiUrl: Deno.env.get("KEEWAY_API_URL"), // leave unset, for our tests only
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

const json = (body: unknown, status = 200) => Response.json(body, { status });

async function webhook(req: Request): Promise<Response> {
  let event: KeewayEvent;
  try {
    // The signature covers the raw body, so read it as text.
    event = await verifyWebhook(await req.text(), req.headers.get("Keeway-Signature"), [
      Deno.env.get("KEEWAY_WEBHOOK_SECRET") ?? "",
      Deno.env.get("KEEWAY_WEBHOOK_SECRET_OLD") ?? "",
    ]);
  } catch (err) {
    if (!(err instanceof WebhookSignatureError)) throw err;
    return json({ error: "Bad signature" }, 400);
  }
  if (event.type === "checkout.session.paid") {
    const order = orders.get(event.data.reference);
    if (order) markPaid(order);
  }
  return json({ received: true });
}

async function checkout(req: Request): Promise<Response> {
  const { productId } = await req.json();
  const product = products.find((p) => p.id === productId);
  if (!product) return json({ error: "Unknown product" }, 404);

  const reference = `ORD-${crypto.randomUUID().slice(-12)}`;
  const session = await keeway.checkout.sessions.create(
    {
      amount: product.amount,
      currency: product.currency,
      reference,
      description: product.name,
      success_url: `${appUrl}/?order=${reference}`,
      cancel_url: appUrl,
    },
    { idempotencyKey: reference },
  );
  orders.set(reference, { reference, sessionId: session.id, status: "pending" });
  return json({ clientSecret: session.client_secret, reference }, 201);
}

async function orderStatus(reference: string): Promise<Response> {
  const order = orders.get(reference);
  if (!order) return json({ error: "Unknown order" }, 404);
  // The webhook may still be on its way, so ask Keeway.
  if (order.status !== "paid") {
    const session = await keeway.checkout.sessions.retrieve(order.sessionId);
    if (session.status === "paid") markPaid(order);
  }
  return json({ reference: order.reference, status: order.status });
}

const orderRoute = new URLPattern({ pathname: "/api/orders/:reference" });

Deno.serve({
  port,
  onListen: () => console.log(`Open ${appUrl}`),
  onError: (err) => {
    console.error(err);
    return json({ error: "Could not reach Keeway. Try again." }, 502);
  },
}, async (req) => {
  const { pathname } = new URL(req.url);
  if (req.method === "POST" && pathname === "/webhooks/keeway") return await webhook(req);
  if (req.method === "POST" && pathname === "/api/checkout") return await checkout(req);
  if (pathname === "/api/products") return json({ publishableKey: Deno.env.get("KEEWAY_PUBLISHABLE_KEY"), products });
  const order = orderRoute.exec(req.url);
  if (order) return await orderStatus(order.pathname.groups.reference!);
  return await serveDir(req, { fsRoot: clientDir, quiet: true });
});
