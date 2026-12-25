import type { Route } from "./+types/keeway-webhook";
import { receiveWebhook } from "../shop.server";

export async function action({ request }: Route.ActionArgs) {
  // Read text, not json(): the signature covers the raw body.
  const signed = await receiveWebhook(await request.text(), request.headers.get("Keeway-Signature"));
  return signed ? Response.json({ received: true }) : Response.json({ error: "Bad signature" }, { status: 400 });
}
