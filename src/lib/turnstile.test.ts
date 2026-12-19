import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { turnstileEnabled, verifyTurnstile } from "./turnstile.ts";

const reply = (status: number, body: unknown) => async () => new Response(JSON.stringify(body), { status });

test("with no secret set every check passes and nothing is called", async () => {
  delete process.env.TURNSTILE_SECRET_KEY;
  assert.equal(turnstileEnabled(), false);
  assert.equal(await verifyTurnstile(undefined, "1.2.3.4", async () => assert.fail("no call")), true);
});

test("with a secret, a missing token fails and a good one passes", async () => {
  process.env.TURNSTILE_SECRET_KEY = "secret";
  assert.equal(await verifyTurnstile("", "1.2.3.4", reply(200, { success: true })), false);
  assert.equal(await verifyTurnstile("tok", "1.2.3.4", reply(200, { success: true })), true);
  assert.equal(await verifyTurnstile("tok", "1.2.3.4", reply(200, { success: false, "error-codes": ["timeout-or-duplicate"] })), false);
});

test("the secret, token and ip are posted, and the ip is left out when unknown", async () => {
  process.env.TURNSTILE_SECRET_KEY = "secret";
  let sent = new URLSearchParams();
  const spy = async (_: string, init: RequestInit) => {
    sent = init.body as URLSearchParams;
    return new Response(JSON.stringify({ success: true }));
  };
  await verifyTurnstile("tok", "9.9.9.9", spy);
  assert.deepEqual([sent.get("secret"), sent.get("response"), sent.get("remoteip")], ["secret", "tok", "9.9.9.9"]);
  await verifyTurnstile("tok", "unknown", spy);
  assert.equal(sent.has("remoteip"), false);
});

test("an outage at Cloudflare does not lock visitors out", async () => {
  process.env.TURNSTILE_SECRET_KEY = "secret";
  assert.equal(await verifyTurnstile("tok", "1.2.3.4", reply(503, {})), true);
  assert.equal(await verifyTurnstile("tok", "1.2.3.4", async () => Promise.reject(new Error("down"))), true);
  delete process.env.TURNSTILE_SECRET_KEY;
});

test("a refusal that is not JSON still fails", async () => {
  process.env.TURNSTILE_SECRET_KEY = "secret";
  assert.equal(await verifyTurnstile("tok", "1.2.3.4", async () => new Response("slow down", { status: 429 })), false);
  delete process.env.TURNSTILE_SECRET_KEY;
});
