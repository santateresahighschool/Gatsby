import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { makeNonce, sha256Hex } from "./nonce.ts";

test("sha256Hex matches the known digest of 'abc'", async () => {
  assert.equal(await sha256Hex("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
});

test("makeNonce hashes the raw value it returns", async () => {
  const { raw, hashed } = await makeNonce();
  assert.match(raw, /^[0-9a-f]{64}$/);
  assert.match(hashed, /^[0-9a-f]{64}$/);
  assert.notEqual(raw, hashed);
  assert.equal(await sha256Hex(raw), hashed);
});

test("every nonce is fresh", async () => {
  const a = await makeNonce();
  const b = await makeNonce();
  assert.notEqual(a.raw, b.raw);
});
