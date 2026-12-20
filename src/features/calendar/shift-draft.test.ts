import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { defaultTimes, endFor, editProblem, nextHalfHour, problem } from "./shift-draft.ts";

test("moving Start keeps the shift length", () => {
  assert.equal(endFor("15:00", "16:30", "17:00"), "18:30");
  assert.equal(endFor("15:00", "15:45", "09:00"), "09:45");
});

test("a broken End falls back to 90 minutes, and a blank Start leaves End alone", () => {
  assert.equal(endFor("15:00", "14:00", "17:00"), "18:30");
  assert.equal(endFor("15:00", "16:30", ""), "16:30");
});

test("End never runs past the day", () => {
  assert.equal(endFor("15:00", "16:30", "23:00"), "23:59");
});

test("nextHalfHour rounds up and stops at 23:30", () => {
  assert.equal(nextHalfHour("19:00"), "19:00");
  assert.equal(nextHalfHour("19:01"), "19:30");
  assert.equal(nextHalfHour("19:31"), "20:00");
  assert.equal(nextHalfHour("23:45"), "23:30");
});

test("default times are 3:00 to 4:30 PM unless today's 3:00 PM has passed", () => {
  assert.deepEqual(defaultTimes("2026-12-21", "2026-12-19", "20:10"), { start: "15:00", end: "16:30" });
  assert.deepEqual(defaultTimes("2026-12-19", "2026-12-19", "10:00"), { start: "15:00", end: "16:30" });
  assert.deepEqual(defaultTimes("2026-12-19", "2026-12-19", "20:10"), { start: "20:30", end: "22:00" });
});

const ok = { title: "Lunch duty", date: "2026-12-21", start: "15:00", end: "16:30", capacity: 12 };

test("problem() names the first thing in the way, in form order", () => {
  assert.equal(problem(ok, "2026-12-19", "10:00"), null);
  assert.equal(problem({ ...ok, title: " " }, "2026-12-19", "10:00"), "Add a title.");
  assert.equal(problem({ ...ok, date: "" }, "2026-12-19", "10:00"), "Pick a date.");
  assert.equal(problem({ ...ok, start: "17:00" }, "2026-12-19", "10:00"), "End has to be after start.");
  assert.equal(problem({ ...ok, capacity: NaN }, "2026-12-19", "10:00"), "Capacity has to be at least 1.");
  assert.equal(problem({ ...ok, capacity: 0 }, "2026-12-19", "10:00"), "Capacity has to be at least 1.");
});

test("a shift that is over is refused, one that is running is not", () => {
  assert.equal(problem({ ...ok, date: "2026-12-12" }, "2026-12-19", "10:00"), "That shift is already over.");
  assert.equal(problem({ ...ok, date: "2026-12-19" }, "2026-12-19", "17:00"), "That shift is already over.");
  assert.equal(problem({ ...ok, date: "2026-12-19" }, "2026-12-19", "16:00"), null);
});

test("editProblem() allows a past shift and an end at midnight, and keeps capacity at or above who is in", () => {
  assert.equal(editProblem({ ...ok, date: "2026-12-12" }, 0), null);
  assert.equal(editProblem({ ...ok, start: "22:00", end: "00:00" }, 0), null);
  assert.equal(editProblem({ ...ok, end: "14:00" }, 0), "End has to be after start.");
  assert.equal(editProblem({ ...ok, title: "" }, 0), "Add a title.");
  assert.equal(editProblem({ ...ok, capacity: 3 }, 5), "5 students are signed up.");
  assert.equal(editProblem({ ...ok, capacity: 5 }, 5), null);
});
