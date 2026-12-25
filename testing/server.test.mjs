// Every server sample must behave the same. SAMPLE=servers/go node --test server.test.mjs
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createKeeway, signWebhook } from "@keeway/js/server";
import { startShop } from "./shop.mjs";

const products = [
  { id: "tote", name: "Ankara tote bag", amount: "18500.00", currency: "NGN" },
  { id: "mug", name: "Enamel mug", amount: "12.50", currency: "USD" },
];

let shop, keeway;
before(async () => {
  shop = await startShop(process.env.SAMPLE);
  keeway = createKeeway({ secretKey: shop.secretKey, apiUrl: shop.api });
});
after(() => {
  shop?.stop();
  if (process.env.SHOW_LOG) console.log(shop?.log());
});

const get = async (path) => {
  const res = await fetch(shop.url + path);
  return { status: res.status, body: await res.json() };
};
const checkout = async (body) => {
  const res = await fetch(`${shop.url}/api/checkout`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
};
const idOf = (clientSecret) => clientSecret.split("_secret_")[0];
const status = async (reference) => (await get(`/api/orders/${reference}`)).body.status;
const send = async (event, { secret = shop.secrets.now, at, signature } = {}) => {
  // Spaces and accents: a server that parses and re-encodes the body fails here.
  const raw = JSON.stringify({ id: "evt_1", object: "event", livemode: false, note: "Adé  ₦", ...event }, null, 1);
  const res = await fetch(`${shop.url}/webhooks/keeway`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Keeway-Signature": signature ?? (await signWebhook(raw, secret, at)) },
    body: raw,
  });
  await res.arrayBuffer();
  return res.status;
};
const paid = (reference) => ({ type: "checkout.session.paid", data: { object: "checkout.session", status: "paid", reference } });

test("serves the shop page", async () => {
  const res = await fetch(shop.url);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /Sample shop/);
  assert.ok(!html.includes(shop.secretKey));
});

test("the server sets the price, not the browser", async () => {
  for (const product of products) {
    const { status, body } = await checkout({ productId: product.id, amount: "1.00" });
    assert.equal(status, 201);
    const session = await keeway.checkout.sessions.retrieve(idOf(body.clientSecret));
    assert.equal(session.client_secret, body.clientSecret);
    assert.equal(body.sessionId, undefined);
    assert.equal(session.amount, product.amount);
    assert.equal(session.currency, product.currency);
    assert.equal(session.reference, body.reference);
    assert.equal(session.success_url, `${shop.url}/?order=${body.reference}`);
  }
});

test("lists the products", { skip: process.env.SAMPLE.startsWith("fullstack/") }, async () => {
  assert.deepEqual((await get("/api/products")).body, { publishableKey: shop.publishableKey, products });
});

test("refuses unknown products and orders", async () => {
  assert.equal((await checkout({ productId: "nope" })).status, 404);
  assert.equal((await get("/api/orders/nope")).status, 404);
});

test("a signed webhook marks the order paid, also when it repeats", async () => {
  const { reference } = (await checkout({ productId: "tote" })).body;
  assert.equal(await status(reference), "pending");
  assert.equal(await send(paid(reference)), 200);
  assert.equal(await status(reference), "paid");
  assert.equal(await send(paid(reference)), 200);
  assert.equal(await status(reference), "paid");
});

test("the old secret works while you roll it", async () => {
  const { reference } = (await checkout({ productId: "mug" })).body;
  assert.equal(await send(paid(reference), { secret: shop.secrets.old }), 200);
  assert.equal(await status(reference), "paid");
});

test("refuses bad, old and missing signatures", async () => {
  const { reference } = (await checkout({ productId: "tote" })).body;
  const now = Math.floor(Date.now() / 1000);
  assert.equal(await send(paid(reference), { secret: "whsec_wrong" }), 400);
  assert.equal(await send(paid(reference), { at: now - 3600 }), 400);
  assert.equal(await send(paid(reference), { signature: "nonsense" }), 400);
  assert.equal(await send(paid(reference), { signature: "" }), 400);
  assert.equal(await status(reference), "pending");
});

test("other events and unknown orders change nothing", async () => {
  const { reference } = (await checkout({ productId: "tote" })).body;
  assert.equal(await send({ type: "checkout.session.payment_failed", data: { reference, reason: "underpaid" } }), 200);
  assert.equal(await send({ type: "payout.paid", data: { id: "po_1" } }), 200);
  assert.equal(await send(paid("ORD-someone-else")), 200);
  assert.equal(await status(reference), "pending");
});

test("asks Keeway when the webhook has not come yet", async () => {
  const { reference, clientSecret } = (await checkout({ productId: "tote" })).body;
  await keeway.test.checkout.finish(idOf(clientSecret), { result: "exact" });
  assert.equal(await status(reference), "paid");
});
