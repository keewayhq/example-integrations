import type { APIRoute } from "astro";
import { receiveWebhook } from "../../lib/shop";

export const POST: APIRoute = async ({ request }) => {
  // Read text, not json(): the signature covers the raw body.
  const signed = await receiveWebhook(await request.text(), request.headers.get("Keeway-Signature"));
  return signed ? Response.json({ received: true }) : Response.json({ error: "Bad signature" }, { status: 400 });
};
