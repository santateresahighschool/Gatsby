import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { isOver } from "./hours-outcomes.ts";

const now = Date.parse("2027-01-10T16:00:00Z");

test("a shift in progress is not over", () => {
  assert.equal(isOver("2027-01-10T17:00:00Z", now), false);
});

test("a shift that ended is over, including the exact end", () => {
  assert.equal(isOver("2027-01-10T15:00:00Z", now), true);
  assert.equal(isOver("2027-01-10T16:00:00Z", now), true);
});

test("a shift with no end is not over", () => {
  assert.equal(isOver(null, now), false);
});
