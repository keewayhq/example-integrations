// Buys something in a real browser. SAMPLE=clients/react node --test browser.test.mjs
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import { root, samples, startShop } from "./shop.mjs";

const sample = process.env.SAMPLE;
const { site, redirect } = samples[sample];
const widget = readFileSync(new URL("node_modules/@keeway/js/dist/widget/v1/keeway.js", import.meta.url), "utf8");
let shop, browser;

before(async () => {
  // Web clients run on the Express server. Full stack samples run on their own.
  shop = site ? await startShop("servers/node-express", { CLIENT_DIR: `${root}${sample}/${site}` }) : await startShop(sample);
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
});
after(async () => {
  await browser?.close();
  shop?.stop();
});

async function open(t) {
  const page = await browser.newPage();
  t.after(() => page.close());
  page.setDefaultTimeout(10_000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const toApi = async (route) => {
    const { pathname, search } = new URL(route.request().url());
    assert.ok(!search.includes("_secret_"), "a client secret must not be in an address");
    const response = await route.fetch({ url: shop.api + pathname + search });
    await route.fulfill({ response });
  };
  await page.route("https://api.keeway.io/**", toApi);
  await page.route("https://pay.keeway.io/**", toApi);
  await page.route("https://widget.keeway.io/v1/keeway.js", (r) => r.fulfill({ contentType: "text/javascript", body: widget }));
  await page.route(/posthog\.com/, (r) => r.abort());
  await page.goto(shop.url);
  // The button sits in a closed shadow root, so click where it is drawn.
  const buttons = page.locator("keeway-button, button.buy");
  await buttons.nth(1).waitFor();
  return { page, errors, buy: (i) => buttons.nth(i).click({ position: { x: 60, y: 24 } }) };
}

// The pop up lives in a closed shadow root, so find its frame by address.
async function frame(page) {
  if (redirect) return page.waitForURL(/pay\.keeway\.io/).then(() => page.mainFrame());
  for (let i = 0; i < 100; i++) {
    const found = page.frames().find((f) => f.url().includes("pay.keeway.io"));
    if (found) return found;
    await page.waitForTimeout(100);
  }
  throw new Error("the checkout did not open");
}

test("pay", async (t) => {
  const { page, buy, errors } = await open(t);
  await buy(0);
  await (await frame(page)).getByRole("button", { name: "Finish the test" }).click();
  await page.getByText(/^Order ORD-\S+ is paid\. Thank you!$/).waitFor();
  assert.deepEqual(errors, []);
});

test("pay too little", { skip: redirect }, async (t) => {
  const { page, buy } = await open(t);
  await buy(1);
  const checkout = await frame(page);
  await checkout.getByRole("radio", { name: /Too little arrives/ }).check();
  await checkout.getByRole("button", { name: "Finish the test" }).click();
  await page.getByText("You sent less than the order. All of the money goes back by itself.").waitFor();
});

test("cancel", { skip: redirect }, async (t) => {
  const { page, buy } = await open(t);
  await buy(1);
  const checkout = await frame(page);
  await checkout.getByRole("radio", { name: /The customer cancels/ }).check();
  await checkout.getByRole("button", { name: "Finish the test" }).click();
  await page.getByText("You cancelled. Nothing was paid.").waitFor();
});
