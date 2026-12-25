// Test your own order code against Keeway's test mode: no browser, no real money.
import assert from "node:assert/strict";
import { test } from "node:test";
import { signWebhook, verifyWebhook } from "@keeway/js/server";
import { keeway, newReference } from "./keeway.ts";

async function checkout() {
  const reference = newReference("ORD");
  return keeway.checkout.sessions.create({ amount: "12.50", currency: "USD", reference }, { idempotencyKey: reference });
}

test("a paid checkout reads as paid", async () => {
  const { id } = await checkout();
  await keeway.test.checkout.finish(id, { result: "exact" });
  const { status, result } = await keeway.checkout.sessions.retrieve(id);
  assert.deepEqual([status, result], ["paid", "exact"]);
});

test("too little money cancels the order", async () => {
  const { id } = await checkout();
  await keeway.test.checkout.finish(id, { result: "less", amount: "10.00" });
  const { status, result } = await keeway.checkout.sessions.retrieve(id);
  assert.deepEqual([status, result], ["cancelled", "less"]);
});

test("the same idempotency key never makes two checkouts", async () => {
  const reference = newReference("ORD");
  const create = () =>
    keeway.checkout.sessions.create({ amount: "12.50", currency: "USD", reference }, { idempotencyKey: reference });
  assert.equal((await create()).id, (await create()).id);
});

test("sign your own event to test a webhook route", async () => {
  const body = JSON.stringify({ id: "evt_1", object: "event", type: "checkout.session.paid", data: { reference: "ORD-1" } });
  const event = await verifyWebhook(body, await signWebhook(body, "whsec_for_tests"), "whsec_for_tests");
  assert.equal(event.type, "checkout.session.paid");
});
