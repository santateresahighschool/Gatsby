import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { dueKind, reminderText, reminderUrl } from "./due.ts";

const start = new Date("2026-12-18T23:00:00Z");
const hours = (n: number) => new Date(start.getTime() - n * 3_600_000);
const early = hours(100);

test("window picks the reminder", () => {
  assert.equal(dueKind(start, early, hours(30)), null);
  assert.equal(dueKind(start, early, hours(23.5)), "24h");
  assert.equal(dueKind(start, early, hours(3)), "24h");
  assert.equal(dueKind(start, early, hours(1.5)), "2h");
  assert.equal(dueKind(start, early, hours(-1)), null);
});

test("a last-minute signup skips the 24 hour reminder", () => {
  assert.equal(dueKind(start, hours(10), hours(5)), null);
  assert.equal(dueKind(start, hours(10), hours(1.5)), "2h");
});

test("text names the day in school time", () => {
  const t = reminderText("24h", "Help desk", start, hours(23), "America/Los_Angeles", "Rm 204");
  assert.deepEqual(t, { title: "Help desk tomorrow", body: "3:00 PM · Rm 204" });
  assert.equal(reminderText("2h", "Help desk", start, hours(1.5), "America/Los_Angeles").title, "Help desk in 2 hours");
});

test("a reminder opens the shift it is about", () => {
  assert.equal(reminderUrl("7c1f"), "/shifts?open=7c1f");
  assert.equal(reminderUrl("a b&c"), "/shifts?open=a%20b%26c");
});
