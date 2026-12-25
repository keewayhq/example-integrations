// Top up your balance in naira.
import { keeway, newReference } from "./keeway.ts";

const reference = newReference("TOP");
const topUp = await keeway.topups.create({ amount: "50000.00", currency: "NGN", reference }, { idempotencyKey: reference });

console.log(`Send NGN ${topUp.amount} to:`, topUp.pay_to);
console.log(`You get USD ${topUp.receive_amount}. Pay before ${topUp.expires_at}.`);

const done = await keeway.test.topups.finish(topUp.id, { result: "completed" });
console.log(`${done.reference}: ${done.status}`);
