import { createKeeway } from "@keeway/js/server";

const secretKey = process.env.KEEWAY_SECRET_KEY ?? "";

// These scripts pay out and refund. Never let a copy and paste do that with real money.
if (!secretKey.startsWith("sk_test_")) {
  console.error("Set KEEWAY_SECRET_KEY to your test key. It starts with sk_test_.");
  process.exit(1);
}

export const keeway = createKeeway({ secretKey, apiUrl: process.env.KEEWAY_API_URL || undefined });

/** In your own code this is the id of the order, pay out or top up in your database. */
export const newReference = (prefix: string) => `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
