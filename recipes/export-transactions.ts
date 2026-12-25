// Show your balance, then write this month's transactions as CSV.
import { writeFile } from "node:fs/promises";
import { keeway } from "./keeway.ts";

const balance = await keeway.balance.retrieve();
for (const { currency, amount } of balance.available) console.log(`Balance: ${currency} ${amount}`);

const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());
const from = `${today.slice(0, 8)}01`;

// A cell that starts with = + - or @ can run as a formula in a spreadsheet. Amounts are safe to leave as they are.
const cell = (value: string) => `"${value.replace(/^[=+\-@\t\r]/, "'$&").replaceAll('"', '""')}"`;

const lines = ["id,created_at,type,status,amount_usd,reference,description"];
let cursor: string | undefined;
do {
  const page = await keeway.transactions.list({ from, to: today, limit: 100, cursor });
  for (const t of page.data) {
    lines.push([t.id, t.created_at, t.type, t.status, t.amount, cell(t.reference), cell(t.description)].join(","));
  }
  cursor = page.next_cursor ?? undefined;
} while (cursor);

await writeFile("transactions.csv", `${lines.join("\n")}\n`);
console.log(`${lines.length - 1} transactions from ${from} to ${today} in transactions.csv`);
