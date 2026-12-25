// Add, change, pause and remove a webhook endpoint from code.
import { keeway } from "./keeway.ts";

const url = process.argv[2] ?? "https://shop.example.com/webhooks/keeway";

const endpoint = await keeway.webhooks.create({
  url,
  name: "Sample shop",
  events: ["checkout.session.paid", "checkout.session.refunded"],
});
console.log(`Added ${endpoint.id}, ${endpoint.status}`);

const changed = await keeway.webhooks.update(endpoint.id, { events: [...endpoint.events, "payout.failed"] });
console.log(`Now sends ${changed.events.join(", ")}`);

const paused = await keeway.webhooks.update(endpoint.id, { paused: true });
console.log(`Paused: ${paused.paused}`);

console.log(`${(await keeway.webhooks.list()).data.length} endpoints in test mode`);

await keeway.webhooks.delete(endpoint.id);
console.log("Removed");
