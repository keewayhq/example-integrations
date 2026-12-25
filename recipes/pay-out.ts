// Pay out to a bank account, and handle one that fails.
// Needs a test balance: run top-up.ts first.
import { KeewayApiError } from "@keeway/js/server";
import { keeway, newReference } from "./keeway.ts";

async function payOut(reference: string) {
  return keeway.payouts.create(
    {
      amount: "25.00",
      currency: "USD",
      // Use banks.list({ country: "NG" }) for the names and codes. See banks.ts.
      destination: { type: "bank", country: "NG", bank: "GTBank", account_number: "0123456789", account_name: "Ada Obi" },
      reference,
    },
    // The same key never pays twice, so a retry after a timeout is safe.
    { idempotencyKey: reference },
  );
}

try {
  const paid = await payOut(newReference("PAY"));
  console.log(`${paid.reference}: USD ${paid.amount} plus USD ${paid.fee} fee, ${paid.status}`);
  console.log(`${paid.reference}: ${(await keeway.test.payouts.finish(paid.id, { result: "paid" })).status}`);

  const failed = await payOut(newReference("PAY"));
  const after = await keeway.test.payouts.finish(failed.id, { result: "failed", reason: "account_closed" });
  // The money is back in your balance. Ask for another account, then use a new reference.
  console.log(`${after.reference}: ${after.status}, ${after.failure_reason}`);
} catch (err) {
  if (!(err instanceof KeewayApiError)) throw err;
  // Keep the request id: support finds the call with it.
  console.error(`${err.status} ${err.code}: ${err.message} (request ${err.requestId})`);
  process.exitCode = 1;
}
