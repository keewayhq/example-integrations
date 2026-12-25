// Receive every Keeway event, each one once.
import { createServer } from "node:http";
import { verifyWebhook, WebhookSignatureError, type KeewayEvent } from "@keeway/js/server";

const secrets = [process.env.KEEWAY_WEBHOOK_SECRET ?? "", process.env.KEEWAY_WEBHOOK_SECRET_OLD ?? ""];

// Use a table with a unique event id instead, and save it in the same transaction as your change.
const seen = new Set<string>();

function handle(event: KeewayEvent) {
  switch (event.type) {
    case "checkout.session.paid":
      return `Ship order ${event.data.reference}`;
    case "checkout.session.payment_failed":
      // Never ship on this. All of the money goes back by itself.
      return `Order ${event.data.reference}: ${event.data.reason}, got ${event.data.currency_received} ${event.data.amount_received}`;
    case "checkout.session.expired":
    case "checkout.session.cancelled":
      return `Put the stock of order ${event.data.reference} back`;
    case "checkout.session.refunded":
      return `Order ${event.data.reference}: ${event.data.refund_currency} ${event.data.refund_amount} went back`;
    case "payout.processing":
      return `Pay out ${event.data.reference} is on its way`;
    case "payout.paid":
      return `Pay out ${event.data.reference} arrived`;
    case "payout.failed":
      return `Pay out ${event.data.reference} failed: ${event.data.failure_reason}`;
    case "topup.completed":
      return `Your balance grew by USD ${event.data.receive_amount}`;
    default:
      // New events can come later. Answer 200 so we don't send them again.
      return `Skipped ${(event as { type: string }).type}`;
  }
}

createServer(async (req, res) => {
  if (req.method !== "POST" || req.url !== "/webhooks/keeway") return res.writeHead(404).end();
  // The signature covers the exact bytes, so read the body before anything parses it.
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk);
  try {
    const event = await verifyWebhook(Buffer.concat(chunks).toString("utf8"), req.headers["keeway-signature"] as string, secrets);
    if (!seen.has(event.id)) {
      console.log(handle(event));
      seen.add(event.id);
    }
    res.writeHead(200).end();
  } catch (err) {
    if (!(err instanceof WebhookSignatureError)) console.error(err);
    // Anything but a 2xx makes Keeway try again later.
    res.writeHead(err instanceof WebhookSignatureError ? 400 : 500).end();
  }
}).listen(Number(process.env.PORT || 4242), () => console.log("Waiting for events on /webhooks/keeway"));
