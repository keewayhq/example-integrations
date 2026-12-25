import { text } from "node:stream/consumers";
import type { NextApiRequest, NextApiResponse } from "next";
import { receiveWebhook } from "@/lib/shop";

// The signature covers the raw body, so stop Next.js from parsing it.
export const config = { api: { bodyParser: false } };

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST" });
  const signed = await receiveWebhook(await text(req), req.headers["keeway-signature"] as string | undefined);
  if (!signed) return res.status(400).json({ error: "Bad signature" });
  res.json({ received: true });
}
