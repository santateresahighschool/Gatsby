import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { attempt } from "./attempt.ts";

const on = { online: () => true };

test("a normal answer passes through", async () => {
  assert.deepEqual(await attempt(async () => ({ ok: true as const, n: 1 }), on), { ok: true, n: 1 });
  assert.deepEqual(await attempt(async () => ({ ok: false as const, reason: "shift_full" as const }), on), { ok: false, reason: "shift_full" });
});

test("offline never calls the server", async () => {
  let called = false;
  const r = await attempt(async () => ((called = true), { ok: true }), { online: () => false });
  assert.deepEqual(r, { ok: false, reason: "offline" });
  assert.equal(called, false);
});

test("a rejected request is a failure, not an exception", async () => {
  assert.deepEqual(await attempt(() => Promise.reject(new Error("fetch failed")), on), { ok: false, reason: "error" });
  let up = true;
  assert.deepEqual(await attempt(async () => { up = false; throw new Error("x"); }, { online: () => up }), { ok: false, reason: "offline" });
});

test("no answer in time is offline, and a late answer is ignored", async () => {
  const r = await attempt(() => new Promise<{ ok: true }>((res) => setTimeout(() => res({ ok: true }), 200)), { ...on, ms: 20 });
  assert.deepEqual(r, { ok: false, reason: "offline" });
});
