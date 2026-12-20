import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { firstSchoolDay, nextShiftWeek, weekLabel } from "./week-default.ts";

// 2026-12-19 is a Saturday, so the week of Dec 14 holds it and Dec 21 is the next Monday.
test("this week on a school day opens on today", () => {
  assert.equal(firstSchoolDay("2026-12-14", "2026-12-16"), "2026-12-16");
});

test("this week on a weekend opens on next Monday", () => {
  assert.equal(firstSchoolDay("2026-12-14", "2026-12-19"), "2026-12-21");
  assert.equal(firstSchoolDay("2026-12-14", "2026-12-20"), "2026-12-21");
});

test("a later week opens on its Monday", () => {
  assert.equal(firstSchoolDay("2026-12-21", "2026-12-19"), "2026-12-21");
  assert.equal(firstSchoolDay("2027-01-04", "2026-12-19"), "2027-01-04");
});

test("a past week does not open on a day that is gone", () => {
  assert.equal(firstSchoolDay("2026-12-07", "2026-12-16"), "2026-12-16");
  assert.equal(firstSchoolDay("2026-12-07", "2026-12-19"), "2026-12-21");
});

test("the week label keeps the year, names the second month when it changes, and shows the new year only across New Year", () => {
  assert.equal(weekLabel("2026-12-14"), "Dec 14 – 20, 2026");
  assert.equal(weekLabel("2026-11-30"), "Nov 30 – Dec 6, 2026");
  assert.equal(weekLabel("2026-12-28"), "Dec 28 – Jan 3, 2027");
  assert.equal(weekLabel("2025-12-29"), "Dec 29 – Jan 4, 2026");
});

test("the next week with a shift is the Monday of the first shift after this week", () => {
  assert.equal(nextShiftWeek(["2026-12-16", "2027-01-13", "2027-02-01"], "2026-12-14"), "2027-01-11");
  assert.equal(nextShiftWeek(["2026-12-16", "2026-12-21"], "2026-12-14"), "2026-12-21");
  assert.equal(nextShiftWeek(["2026-12-16"], "2026-12-14"), null);
});
