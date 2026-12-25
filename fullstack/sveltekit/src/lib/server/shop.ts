import { randomUUID } from "node:crypto";
import { createKeeway, verifyWebhook, WebhookSignatureError, type KeewayEvent } from "@keeway/js/server";
import * as env from "$app/env/private";

// Prices live on the server. Amounts are text, never floats.
export const products = [
  { id: "tote", name: "Ankara tote bag", amount: "18500.00", currency: "NGN" },
  { id: "mug", name: "Enamel mug", amount: "12.50", currency: "USD" },
] as const;

interface Order {
  reference: string;
  sessionId: string;
  status: "pending" | "paid";
}

// Use your database here. globalThis only keeps the sample alive between reloads.
const memory = globalThis as unknown as { orders?: Map<string, Order> };
const orders = (memory.orders ??= new Map());

const connect = () =>
  createKeeway({
    secretKey: env.KEEWAY_SECRET_KEY!,
    apiUrl: env.KEEWAY_API_URL, // leave unset, for our tests only
  });

/** Null when we do not sell this product. */
export async function createCheckout(productId: unknown) {
  const product = products.find((p) => p.id === productId);
  if (!product) return null;

  const appUrl = env.APP_URL ?? "http://localhost:4242";
  const reference = `ORD-${randomUUID().slice(-12)}`;
  const session = await connect().checkout.sessions.create(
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
  return { clientSecret: session.client_secret, reference };
}

/** Null when we do not know this order. */
export async function getOrder(reference: string) {
  const order = orders.get(reference);
  if (!order) return null;
  // The webhook may still be on its way, so ask Keeway.
  if (order.status !== "paid") {
    const session = await connect().checkout.sessions.retrieve(order.sessionId);
    if (session.status === "paid") markPaid(order);
  }
  return { reference, status: order.status };
}

function markPaid(order: Order) {
  if (order.status === "paid") return; // webhooks can repeat
  order.status = "paid";
  console.log(`Order ${order.reference} is paid. Ship it.`);
}

/** Pass the raw body, exactly as it came: the signature covers it. False when it is not from Keeway. */
export async function receiveWebhook(rawBody: string, signature: string | null | undefined): Promise<boolean> {
  let event: KeewayEvent;
  try {
    event = await verifyWebhook(rawBody, signature, [
      env.KEEWAY_WEBHOOK_SECRET ?? "",
      env.KEEWAY_WEBHOOK_SECRET_OLD ?? "",
    ]);
  } catch (err) {
    if (err instanceof WebhookSignatureError) return false;
    throw err;
  }
  if (event.type === "checkout.session.paid") {
    const order = orders.get(event.data.reference);
    if (order) markPaid(order);
  }
  return true;
}
