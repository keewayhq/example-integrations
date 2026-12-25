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

const json = (body: unknown, status = 200) => Response.json(body, { status });

Bun.serve({
  port: Number(PORT),
  routes: {
    "/webhooks/keeway": {
      POST: async (req) => {
        let event: KeewayEvent;
        try {
          // The signature covers the raw body, so read it as text.
          event = await verifyWebhook(await req.text(), req.headers.get("Keeway-Signature"), [
            process.env.KEEWAY_WEBHOOK_SECRET ?? "",
            process.env.KEEWAY_WEBHOOK_SECRET_OLD ?? "",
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
      },
    },

    "/api/products": () => json({ publishableKey: process.env.KEEWAY_PUBLISHABLE_KEY, products }),

    "/api/checkout": {
      POST: async (req) => {
        const { productId } = (await req.json()) as { productId?: string };
        const product = products.find((p) => p.id === productId);
        if (!product) return json({ error: "Unknown product" }, 404);

        const reference = `ORD-${crypto.randomUUID().slice(-12)}`;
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
        return json({ clientSecret: session.client_secret, reference }, 201);
      },
    },

    "/api/orders/:reference": async (req) => {
      const order = orders.get(req.params.reference);
      if (!order) return json({ error: "Unknown order" }, 404);
      // The webhook may still be on its way, so ask Keeway.
      if (order.status !== "paid") {
        const session = await keeway.checkout.sessions.retrieve(order.sessionId);
        if (session.status === "paid") markPaid(order);
      }
      return json({ reference: order.reference, status: order.status });
    },
  },

  async fetch(req) {
    const { pathname } = new URL(req.url); // the URL class removes any ".."
    const file = Bun.file(`${CLIENT_DIR}${pathname === "/" ? "/index.html" : pathname}`);
    return (await file.exists()) ? new Response(file) : new Response("Not found", { status: 404 });
  },

  error(err) {
    console.error(err);
    return json({ error: "Could not reach Keeway. Try again." }, 502);
  },
});

console.log(`Open ${APP_URL}`);
