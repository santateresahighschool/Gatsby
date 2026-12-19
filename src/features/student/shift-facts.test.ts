import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { earnsLine, forGrade } from "./shift-facts.ts";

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
