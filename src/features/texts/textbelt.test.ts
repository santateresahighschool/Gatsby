import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { sendText } from "./textbelt.ts";

const base = { key: "k", phone: "+14155550123", body: "Your shift is soon.", webhookData: "msg-1", replyWebhookUrl: "https://ourgatsby.com/api/texts/reply" };
const reply = (json: unknown, seen?: { init?: RequestInit }) =>
  (async (_url: string, init?: RequestInit) => {
    if (seen) seen.init = init;
    return new Response(JSON.stringify(json));
  }) as unknown as typeof fetch;

test("posts urlencoded form fields with the prefix, webhook url and data", async () => {
  const seen: { init?: RequestInit } = {};
  const r = await sendText({ ...base, fetch: reply({ success: true, textId: 77, quotaRemaining: 3 }, seen) });
  assert.deepEqual(r, { kind: "sent", textId: "77" });
  assert.equal((seen.init?.headers as Record<string, string>)["content-type"], "application/x-www-form-urlencoded");
  const f = new URLSearchParams(String(seen.init?.body));
  assert.equal(f.get("message"), "Gatsby: Your shift is soon.");
  assert.equal(f.get("replyWebhookUrl"), base.replyWebhookUrl);
  assert.equal(f.get("webhookData"), "msg-1");
  assert.equal(f.get("key"), "k");
});

test("dry run signs with the _test key so no quota is used", async () => {
  const seen: { init?: RequestInit } = {};
  await sendText({ ...base, dryRun: true, fetch: reply({ success: true, textId: 1 }, seen) });
  assert.equal(new URLSearchParams(String(seen.init?.body)).get("key"), "k_test");
});

test("out of quota is its own outcome, other errors are rejections, a dead network is retryable", async () => {
  assert.deepEqual(await sendText({ ...base, fetch: reply({ success: false, quotaRemaining: 0, error: "Out of quota" }) }), { kind: "out_of_quota" });
  assert.deepEqual(await sendText({ ...base, fetch: reply({ success: false, error: "Invalid phone number" }) }), { kind: "rejected", error: "Invalid phone number" });
  const down = (async () => {
    throw new Error("offline");
  }) as unknown as typeof fetch;
  assert.deepEqual(await sendText({ ...base, fetch: down }), { kind: "network", error: "offline" });
});

test("a body with a link never reaches the network", async () => {
  let called = false;
  const spy = (async () => {
    called = true;
    return new Response("{}");
  }) as unknown as typeof fetch;
  const r = await sendText({ ...base, body: "see ourgatsby.com", fetch: spy });
  assert.deepEqual(r, { kind: "rejected", error: "text_has_url" });
  assert.equal(called, false);
});
