// A small stand-in for the Keeway API in test mode, so CI needs no keys.
import { createServer } from "node:http";
import { randomBytes } from "node:crypto";

const RESULTS = { exact: "The exact amount arrives", less: "Too little arrives", cancelled: "The customer cancels", expired: "Time runs out" };

// The checkout page: pick how it ends, then tell the shop's page.
const page = ({ client_secret, url, ...session }, publishableKey) => `<!doctype html><html lang="en"><title>Test checkout</title><body>
<fieldset><legend>How should this test end?</legend>${Object.entries(RESULTS)
  .map(([value, label]) => `<label><input type="radio" name="result" value="${value}"${value === "exact" ? " checked" : ""}>${label}</label>`)
  .join("")}</fieldset><button id="finish">Finish the test</button><button id="close">Close</button>
<script>
const q = new URLSearchParams(location.search), session = ${JSON.stringify(session)}, embed = q.get("embed");
const clientSecret = session.id + "_secret_" + location.hash.slice(1);
const send = (type, extra) => embed && parent.postMessage({ keeway: 1, type, sessionId: session.id, ...extra }, q.get("origin"));
document.querySelector("#close").onclick = () => send("closed");
document.querySelector("#finish").onclick = async () => {
  const result = document.querySelector(":checked").value;
  await fetch("/mock/finish/" + session.id, { method: "POST", headers: { "Keeway-Client-Secret": clientSecret }, body: JSON.stringify({ result }) });
  send("result", { result });
  if (result === "exact" && !embed) return location.assign(session.success_url);
  if (result === "exact" || result === "cancelled") send("closed");
};
if (embed && q.get("key") !== ${JSON.stringify(publishableKey)}) send("error", { code: "key_not_allowed", message: "Wrong publishable key" });
else send("ready");
</script></body></html>`;

export async function startMock({ secretKey, publishableKey }) {
  const sessions = new Map();
  const byKey = new Map();

  const server = createServer(async (req, res) => {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const answer = (status, body, type = "application/json") => {
      res.writeHead(status, { "Content-Type": type, "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Authorization, Keeway-Client-Secret" });
      res.end(typeof body === "string" ? body : JSON.stringify(body));
    };
    const refuse = (status, code) => answer(status, { error: { code, message: code } });
    const { pathname } = new URL(req.url, "http://mock");
    const id = pathname.match(/cs_test_[a-z0-9]+/)?.[0];
    const session = sessions.get(id);
    const finish = ({ result }) => {
      session.result = result;
      if (result === "exact") Object.assign(session, { status: "paid", paid_at: new Date().toISOString() });
      else session.status = result === "expired" ? "expired" : "cancelled";
    };

    if (req.method === "OPTIONS") return answer(204, "");
    if (id && !session) return refuse(404, "not_found");
    if (pathname === `/c/${id}`) return answer(200, page(session, publishableKey), "text/html");
    const opens = req.headers["keeway-client-secret"] === session?.client_secret;
    if (pathname === `/mock/finish/${id}` && !opens) return refuse(404, "not_found");
    if (pathname === `/mock/finish/${id}`) return finish(JSON.parse(raw)), answer(200, session);
    if (pathname === `/v1/checkout/sessions/${id}/public` && !opens) return refuse(404, "not_found");
    if (pathname === `/v1/checkout/sessions/${id}/public` && req.headers.authorization !== `Bearer ${publishableKey}`) return refuse(403, "key_not_allowed");
    if (pathname === `/v1/checkout/sessions/${id}/public`) return answer(200, { id, status: session.status, methods: session.methods });

    if (req.headers.authorization !== `Bearer ${secretKey}`) return refuse(401, "invalid_api_key");
    if (pathname === "/v1/checkout/sessions" && req.method === "POST") {
      const body = JSON.parse(raw);
      const key = req.headers["idempotency-key"];
      if (!key) return refuse(400, "no_idempotency_key");
      if (byKey.has(key)) return answer(200, byKey.get(key));
      if (typeof body.amount !== "string" || !/^\d+\.\d{2}$/.test(body.amount)) return refuse(400, "invalid_amount");
      if (!["NGN", "USD"].includes(body.currency)) return refuse(400, "invalid_currency");
      if (!body.reference) return refuse(400, "invalid_request");
      const made = {
        id: `cs_test_${randomBytes(14).toString("hex")}`,
        object: "checkout.session",
        status: "open",
        result: null,
        livemode: false,
        methods: ["stablecoin"],
        metadata: {},
        created_at: new Date().toISOString(),
        paid_at: null,
        ...body,
      };
      const secret = randomBytes(32).toString("hex");
      made.client_secret = `${made.id}_secret_${secret}`;
      made.url = `https://pay.keeway.io/c/${made.id}#${secret}`;
      sessions.set(made.id, made);
      byKey.set(key, made);
      return answer(201, made);
    }
    if (pathname === `/v1/checkout/sessions/${id}`) return answer(200, session);
    if (pathname === `/v1/test/checkout/sessions/${id}/finish`) return finish(JSON.parse(raw)), answer(200, session);
    refuse(404, "not_found");
  });

  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
}
