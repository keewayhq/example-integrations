// Refund a paid order. It is always the whole order, once, to where the money came from.
import { keeway, newReference } from "./keeway.ts";

const reference = newReference("ORD");
const session = await keeway.checkout.sessions.create(
  { amount: "40.00", currency: "USD", reference, customer: { email: "ada@customer.example" } },
  { idempotencyKey: reference },
);
await keeway.test.checkout.finish(session.id, { result: "exact" });

const refund = await keeway.checkout.refunds.create(
  session.id,
  { reason: "Order cancelled" },
  { idempotencyKey: `${reference}-refund` },
);
console.log(`Refund ${refund.id}: ${refund.send_currency} ${refund.send_amount}, ${refund.status}`);
