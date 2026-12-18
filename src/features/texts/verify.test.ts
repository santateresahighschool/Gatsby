import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { verifyReply } from "./verify.ts";

const key = "test-key";
const body = JSON.stringify({ textId: "123", fromNumber: "+15551234567", text: "4:30", data: "abc" });
const now = new Date("2026-12-18T20:00:00Z");
const ts = String(Math.floor(now.getTime() / 1000));
const sign = (t: string, b: string, k = key) => createHmac("sha256", k).update(t + b).digest("hex");

test("a correctly signed fresh reply verifies", () => {
  assert.equal(verifyReply({ key, timestamp: ts, signature: sign(ts, body), body, now }), true);
});

test("a tampered body, wrong key or malformed signature fails", () => {
  const sig = sign(ts, body);
  assert.equal(verifyReply({ key, timestamp: ts, signature: sig, body: body.replace("4:30", "5:30"), now }), false);
  assert.equal(verifyReply({ key: "other", timestamp: ts, signature: sig, body, now }), false);
  assert.equal(verifyReply({ key, timestamp: ts, signature: sig.slice(0, 10), body, now }), false);
  assert.equal(verifyReply({ key, timestamp: ts, signature: "", body, now }), false);
  assert.equal(verifyReply({ key: "", timestamp: ts, signature: sig, body, now }), false);
});

test("a timestamp more than 15 minutes old or from the future is refused, 14 minutes is fine", () => {
  const old = String(Number(ts) - 16 * 60);
  assert.equal(verifyReply({ key, timestamp: old, signature: sign(old, body), body, now }), false);
  const edge = String(Number(ts) - 14 * 60);
  assert.equal(verifyReply({ key, timestamp: edge, signature: sign(edge, body), body, now }), true);
  const future = String(Number(ts) + 16 * 60);
  assert.equal(verifyReply({ key, timestamp: future, signature: sign(future, body), body, now }), false);
  assert.equal(verifyReply({ key, timestamp: "abc", signature: sign("abc", body), body, now }), false);
});
