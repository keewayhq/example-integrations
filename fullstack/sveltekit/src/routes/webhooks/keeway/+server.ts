import { receiveWebhook } from "#lib/server/shop.ts";
import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async ({ request }) => {
  // Read text, not json(): the signature covers the raw body.
  const signed = await receiveWebhook(await request.text(), request.headers.get("Keeway-Signature"));
  return signed ? Response.json({ received: true }) : Response.json({ error: "Bad signature" }, { status: 400 });
};
