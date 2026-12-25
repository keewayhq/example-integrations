import type { NextApiRequest, NextApiResponse } from "next";
import { createCheckout } from "@/lib/shop";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST" });
  try {
    const checkout = await createCheckout(req.body?.productId);
    if (!checkout) return res.status(404).json({ error: "Unknown product" });
    res.status(201).json(checkout);
  } catch (err) {
    console.error(err);
    res.status(502).json({ error: "Could not reach Keeway. Try again." });
  }
}
