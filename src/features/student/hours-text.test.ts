import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { fmtHoursMinutes, goalLines, hoursParts, hoursHint, parseHours, waitingLabel, wantsNextOpen } from "./hours-text.ts";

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
  assert.equal(parseHours("99"), 1.65);
  assert.equal(parseHours("601"), null);
  assert.equal(parseHours("45.5"), null);
  assert.equal(parseHours("24"), 24);
});

test("a bare whole number over 24 reads as minutes", () => {
  assert.equal(parseHours("45"), 0.75);
  assert.equal(parseHours("90"), 1.5);
  assert.equal(parseHours("600"), 10);
  assert.equal(hoursHint("45"), "45 m");
});

test("hoursParts splits an amount into hours and minutes", () => {
  assert.deepEqual(hoursParts(0.25), { h: 0, m: 15 });
  assert.deepEqual(hoursParts(12.5), { h: 12, m: 30 });
  assert.deepEqual(hoursParts(2), { h: 2, m: 0 });
});

test("goalLines says what is left and what booked shifts cover", () => {
  assert.deepEqual(goalLines(4.5, 20, 0), ["15 h 30 m to go"]);
  assert.deepEqual(goalLines(4.5, 20, 6), ["15 h 30 m to go", "6 h booked, 9 h 30 m still to find"]);
  assert.deepEqual(goalLines(4.5, 20, 16), ["15 h 30 m to go", "16 h booked, enough to reach your goal"]);
  assert.deepEqual(goalLines(26, 25, 3), ["Goal reached"]);
  assert.deepEqual(goalLines(25, 25, 0), ["Goal reached"]);
  assert.deepEqual(goalLines(0, 0, 0), []);
  assert.deepEqual(goalLines(19.75, 20, 0), ["15 m to go"]);
});

test("waitingLabel names who the row is waiting on", () => {
  assert.equal(waitingLabel({ asked: true, hours: 2 }), "Sent to your teacher");
  assert.equal(waitingLabel({ hours: null }), "No check-out");
  assert.equal(waitingLabel({ hours: 1.25 }), "Being counted");
});

test("a shift in progress is counting", () => {
  assert.equal(waitingLabel({ live: true, hours: null }), "Checked in, counting");
});

test("the next open shift is offered until the goal is reached", () => {
  assert.equal(wantsNextOpen(0, 20), true);
  assert.equal(wantsNextOpen(4.5, 20), true);
  assert.equal(wantsNextOpen(20, 20), false);
  assert.equal(wantsNextOpen(0, 0), true);
  assert.equal(wantsNextOpen(3, 0), false);
});

test("hoursHint reads the amount back or says what to fix", () => {
  assert.equal(hoursHint(""), null);
  assert.equal(hoursHint("  "), null);
  assert.equal(hoursHint("1.5"), "1 h 30 m");
  assert.equal(hoursHint("1h30"), "1 h 30 m");
  assert.equal(hoursHint("two"), "Use a number like 1.5, up to 24");
  assert.equal(hoursHint("25"), "25 m");
  assert.equal(hoursHint("700"), "Use a number like 1.5, up to 24");
  assert.equal(hoursHint("0"), "Use a number like 1.5, up to 24");
});
