import type { NextApiRequest, NextApiResponse } from "next";
import { getOrder } from "@/lib/shop";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    const order = await getOrder(String(req.query.reference));
    if (!order) return res.status(404).json({ error: "Unknown order" });
    res.json(order);
  } catch (err) {
    console.error(err);
    res.status(502).json({ error: "Could not reach Keeway. Try again." });
  }
}
