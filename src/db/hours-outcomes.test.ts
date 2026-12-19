import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { inProgress, isOver } from "./hours-outcomes.ts";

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

test("a checked-in shift before its end is in progress", () => {
  assert.equal(inProgress("2027-01-10T15:10:00Z", "2027-01-10T17:00:00Z", now), true);
});

test("a shift not checked in to, or already over, is not in progress", () => {
  assert.equal(inProgress(null, "2027-01-10T17:00:00Z", now), false);
  assert.equal(inProgress("2027-01-10T14:10:00Z", "2027-01-10T15:00:00Z", now), false);
});
