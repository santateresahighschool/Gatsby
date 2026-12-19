import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { checkInLine, earnsLine, opensAt, forGrade, hiddenByGrade, withinHorizon } from "./shift-facts.ts";

const all = { id: "a" };
const upper = { id: "b", grades: [11, 12] };
const lower = { id: "c", grades: [9, 10] };

test("a student sees open shifts and shifts for their own grade only", () => {
  assert.deepEqual(forGrade([all, upper, lower], 10).map((s) => s.id), ["a", "c"]);
  assert.deepEqual(forGrade([all, upper, lower], 12).map((s) => s.id), ["a", "b"]);
});

test("a shift the student already holds stays visible", () => {
  assert.deepEqual(forGrade([upper], 10, { b: {} }).map((s) => s.id), ["b"]);
  assert.deepEqual(forGrade([upper], 10, new Set(["b"])).map((s) => s.id), ["b"]);
});

test("no grade on file, an empty list or no limit shows everything", () => {
  assert.equal(forGrade([upper], null).length, 1);
  assert.equal(forGrade([{ id: "d", grades: [] }], 10).length, 1);
});

test("hours line says the number when it is fixed and the scan when it is not", () => {
  assert.equal(earnsLine("fixed", 2), "Earns 2 h");
  assert.equal(earnsLine("fixed", 1.5), "Earns 1.5 h");
  assert.equal(earnsLine("fixed", 2.0), "Earns 2 h");
  assert.equal(earnsLine("actual", 2), "Earns hours for the time you scan in");
  assert.equal(earnsLine("fixed"), "Earns hours for the time you scan in");
});

test("shifts left out by grade are counted, and held ones are not", () => {
  assert.equal(hiddenByGrade([all, upper, lower], 10), 1);
  assert.equal(hiddenByGrade([all, upper, lower], 12), 1);
  assert.equal(hiddenByGrade([upper, lower], 10, { b: {} }), 0);
  assert.equal(hiddenByGrade([upper], null), 0);
});

test("the horizon keeps the next days and anything the student holds", () => {
  const xs = [{ id: "a", date: "2026-12-20" }, { id: "b", date: "2027-01-03" }, { id: "c", date: "2027-01-04" }, { id: "d", date: "2027-03-01" }];
  assert.deepEqual(withinHorizon(xs, "2027-01-03").map((s) => s.id), ["a", "b"]);
  assert.deepEqual(withinHorizon(xs, "2027-01-03", { d: {} }).map((s) => s.id), ["a", "b", "d"]);
});

test("check-in opens the set number of minutes before the shift and never before midnight", () => {
  assert.equal(opensAt("15:30", 15), "15:15");
  assert.equal(opensAt("15:00", 15), "14:45");
  assert.equal(opensAt("00:10", 15), "00:00");
  assert.equal(opensAt("15:30", 0), "15:30");
});

test("the check-in line says when it opens, then that it is open, and always the way in", () => {
  assert.equal(checkInLine("3:15 PM", false), "Check-in opens at 3:15 PM. Tap the round Check in button, then scan the code at the door.");
  assert.equal(checkInLine("3:15 PM", true), "Check-in is open. Tap the round Check in button, then scan the code at the door.");
});
