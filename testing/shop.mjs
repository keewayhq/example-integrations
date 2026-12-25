// Starts a sample next to a Keeway API and gives the tests what they need.
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { startMock } from "./keeway-mock.mjs";

export const root = fileURLToPath(new URL("..", import.meta.url));
export const samples = JSON.parse(readFileSync(new URL("samples.json", import.meta.url), "utf8"));

const freePort = () =>
  new Promise((done) => {
    const s = createServer().listen(0, () => {
      const { port } = s.address();
      s.close(() => done(port));
    });
  });

export async function startShop(path, extra = {}) {
  const secretKey = process.env.KEEWAY_SECRET_KEY || "sk_test_mock";
  const publishableKey = process.env.KEEWAY_PUBLISHABLE_KEY || "pk_test_mock";
  // Set KEEWAY_API_URL to run against a real Keeway API with your own test key.
  const mock = process.env.KEEWAY_API_URL ? { url: process.env.KEEWAY_API_URL, close() {} } : await startMock({ secretKey, publishableKey });
  const port = await freePort();
  const url = `http://localhost:${port}`;
  const secrets = { now: "whsec_new_secret_for_tests", old: "whsec_old_secret_for_tests" };
  const env = {
    ...process.env,
    PORT: String(port),
    APP_URL: url,
    KEEWAY_API_URL: mock.url,
    KEEWAY_SECRET_KEY: secretKey,
    KEEWAY_PUBLISHABLE_KEY: publishableKey,
    KEEWAY_WEBHOOK_SECRET: secrets.now,
    KEEWAY_WEBHOOK_SECRET_OLD: secrets.old,
    ...extra,
  };
  const child = spawn("bash", ["-c", samples[path].start], { cwd: `${root}${path}`, env, detached: true });
  let log = "";
  child.stdout.on("data", (d) => (log += d));
  child.stderr.on("data", (d) => (log += d));
  const stop = () => {
    try {
      process.kill(-child.pid, "SIGKILL");
    } catch {}
    mock.close();
  };
  for (let i = 0; ; i++) {
    try {
      if ((await fetch(url)).ok) break;
    } catch {}
    if (i > 240 || child.exitCode !== null) {
      stop();
      throw new Error(`${path} did not start\n${log}`);
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  return { url, api: mock.url, secretKey, publishableKey, secrets, stop, log: () => log };
}
