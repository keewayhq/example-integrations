# Keeway recipes

Short scripts for the rest of the API, with `@keeway/js/server`. They only run with a test key, so no real money moves.

| File | What it shows |
| --- | --- |
| [`refund.ts`](refund.ts) | Refund part of an order, then the rest |
| [`top-up.ts`](top-up.ts) | Top up your balance in naira |
| [`pay-out.ts`](pay-out.ts) | Pay out to a bank account, and handle one that fails |
| [`banks.ts`](banks.ts) | List the banks you can pay out to |
| [`export-transactions.ts`](export-transactions.ts) | Read your balance and save this month's transactions as CSV |
| [`webhook-endpoints.ts`](webhook-endpoints.ts) | Add, change, pause and remove a webhook endpoint |
| [`webhooks.ts`](webhooks.ts) | Receive every event, each one once |
| [`paid-order.test.ts`](paid-order.test.ts) | Test your own code with test mode results |

## Run them

You need Node 22.18 or newer. It runs TypeScript by itself.

```sh
cp .env.example .env
npm install
```

Put your test key in `.env`, then run any of them. Run `top-up.ts` before `pay-out.ts`, so there is a test balance to pay from.

```sh
node --env-file=.env top-up.ts
node --env-file=.env pay-out.ts
npm test
```
