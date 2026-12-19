import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { dueKind, isQuietHour, reminderText, reminderUrl } from "./due.ts";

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
  assert.equal(reminderText("2h", "Help desk", start, hours(1.5), "America/Los_Angeles").title, "Help desk in 90 min");
});

test("a 2 hour reminder says the real wait", () => {
  const say = (h: number) => reminderText("2h", "Help desk", start, hours(h), "America/Los_Angeles").title;
  assert.equal(say(2), "Help desk in 2 hours");
  assert.equal(say(1), "Help desk in 1 hour");
  assert.equal(say(0.42), "Help desk in 25 min");
  assert.equal(say(0.01), "Help desk in 5 min");
});

test("pushes hold overnight in school time", () => {
  const at = (iso: string) => new Date(iso);
  assert.equal(isQuietHour(at("2026-12-18T13:00:00Z"), "America/Los_Angeles"), true); // 5 AM
  assert.equal(isQuietHour(at("2026-12-18T15:00:00Z"), "America/Los_Angeles"), false); // 7 AM
  assert.equal(isQuietHour(at("2026-12-19T04:30:00Z"), "America/Los_Angeles"), false); // 8:30 PM
  assert.equal(isQuietHour(at("2026-12-19T05:00:00Z"), "America/Los_Angeles"), true); // 9 PM
});

test("a reminder opens the shift it is about", () => {
  assert.equal(reminderUrl("7c1f"), "/shifts?open=7c1f");
  assert.equal(reminderUrl("a b&c"), "/shifts?open=a%20b%26c");
});
