// Refund part of a paid order, then the rest.
import { keeway, newReference } from "./keeway.ts";

const reference = newReference("ORD");
const session = await keeway.checkout.sessions.create(
  { amount: "40.00", currency: "USD", reference, customer: { email: "ada@customer.example" } },
  { idempotencyKey: reference },
);
await keeway.test.checkout.finish(session.id, { result: "paid" });

const part = await keeway.checkout.refunds.create(
  session.id,
  { amount: "15.00", reason: "One mug arrived broken" },
  { idempotencyKey: `${reference}-refund-1` },
);
console.log(`Part refund ${part.id}: ${part.currency} ${part.amount}, ${part.status}`);

// Leave the amount out to send back all that is left.
const rest = await keeway.checkout.refunds.create(
  session.id,
  { reason: "Order cancelled" },
  { idempotencyKey: `${reference}-refund-2` },
);
console.log(`Last refund ${rest.id}: ${rest.currency} ${rest.amount}, ${rest.status}`);

const refunds = await keeway.checkout.refunds.list(session.id);
console.log(`${refunds.data.length} refunds on ${reference}`);
