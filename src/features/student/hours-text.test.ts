import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { fmtHoursMinutes, goalLines, parseHours } from "./hours-text.ts";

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

test("goalLines says what is left and what booked shifts cover", () => {
  assert.deepEqual(goalLines(4.5, 20, 0), ["15.5 h to go"]);
  assert.deepEqual(goalLines(4.5, 20, 6), ["15.5 h to go", "6.0 h booked, 9.5 h still to find"]);
  assert.deepEqual(goalLines(4.5, 20, 16), ["15.5 h to go", "16.0 h booked, enough to reach your goal"]);
  assert.deepEqual(goalLines(26, 25, 3), ["Goal reached"]);
  assert.deepEqual(goalLines(25, 25, 0), ["Goal reached"]);
  assert.deepEqual(goalLines(0, 0, 0), []);
});
