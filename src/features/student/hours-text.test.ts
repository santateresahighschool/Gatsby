import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { fmtHoursMinutes, parseHours } from "./hours-text.ts";

test("fmtHoursMinutes reads hours as clock time", () => {
  assert.equal(fmtHoursMinutes(12.5), "12 h 30 m");
  assert.equal(fmtHoursMinutes(2), "2 h");
  assert.equal(fmtHoursMinutes(0.25), "15 m");
  assert.equal(fmtHoursMinutes(0), "0 m");
});

test("parseHours accepts the ways a student types an amount", () => {
  assert.equal(parseHours("1.5"), 1.5);
  assert.equal(parseHours("2"), 2);
  assert.equal(parseHours("1,5"), 1.5);
  assert.equal(parseHours("1:30"), 1.5);
  assert.equal(parseHours("1h30"), 1.5);
  assert.equal(parseHours("1 h 30 m"), 1.5);
  assert.equal(parseHours("90m"), 1.5);
  assert.equal(parseHours(".5"), 0.5);
  assert.equal(parseHours("0"), null);
  assert.equal(parseHours("abc"), null);
  assert.equal(parseHours(""), null);
  assert.equal(parseHours("99"), null);
});
