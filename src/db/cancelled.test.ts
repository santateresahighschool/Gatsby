import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { isLateCancel } from "./cancelled.ts";

const start = "2026-12-22T23:00:00Z";

test("a cancel more than 24 hours ahead is on time", () => {
  assert.equal(isLateCancel("2026-12-21T22:59:00Z", start), false);
});

test("a cancel exactly 24 hours ahead or closer is late", () => {
  assert.equal(isLateCancel("2026-12-21T23:00:00Z", start), true);
  assert.equal(isLateCancel("2026-12-22T22:30:00Z", start), true);
});
