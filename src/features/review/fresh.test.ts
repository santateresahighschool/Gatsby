import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { neverHadCheckins } from "./fresh.ts";

test("review: a school with no shifts and no signups has never had a check-in", () => {
  assert.equal(neverHadCheckins(0, 0), true);
});

test("review: any shift or signup means an empty queue is a caught-up queue", () => {
  assert.equal(neverHadCheckins(1, 0), false);
  assert.equal(neverHadCheckins(0, 2), false);
});
