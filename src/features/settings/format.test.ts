import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { formatValue } from "./format.ts";

test("lead times say before start, and zero says At start", () => {
  assert.equal(formatValue("school.checkin_opens_minutes", 15), "15 min before");
  assert.equal(formatValue("school.checkin_opens_minutes", 0), "At start");
  assert.equal(formatValue("school.promotion_cutoff_minutes", 120), "120 min before");
  assert.equal(formatValue("school.hours_goal", 25), "25 h");
});
