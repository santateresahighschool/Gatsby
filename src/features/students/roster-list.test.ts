import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { csvCell, gradeKey, hoursCsv, nameMatches, nextSort, sortRows } from "./roster-list.ts";

const s = (name: string, grade: number | null, hours: number, goal = 10) => ({ name, grade, hours, goal });

test("roster list: every typed word must match the name, in any order", () => {
  assert.ok(nameMatches("Kai Okoye", "okoye kai"));
  assert.ok(nameMatches("Kai Okoye", "Okoye, Kai"));
  assert.ok(nameMatches("Kai Okoye", "  "));
  assert.ok(!nameMatches("Kai Okoye", "okoye zed"));
});

test("roster list: a header cycles first, second, then back to the roster order", () => {
  assert.equal(nextSort("hours", ""), "high");
  assert.equal(nextSort("hours", "high"), "low");
  assert.equal(nextSort("hours", "low"), null);
  assert.equal(nextSort("name", "name-desc"), null);
  assert.equal(nextSort("grade", "name"), "grade");
});

test("roster list: sorting by name and grade keeps rows with no grade last both ways", () => {
  const list = () => [s("Zed", 11, 1), s("Ann", null, 2), s("Bo", 9, 3), s("Cy", 11, 4)];
  assert.deepEqual(sortRows(list(), "name", false).map((r) => r.name), ["Ann", "Bo", "Cy", "Zed"]);
  assert.deepEqual(sortRows(list(), "name-desc", false).map((r) => r.name), ["Zed", "Cy", "Bo", "Ann"]);
  assert.deepEqual(sortRows(list(), "grade", false).map((r) => r.name), ["Bo", "Cy", "Zed", "Ann"]);
  assert.deepEqual(sortRows(list(), "grade-desc", false).map((r) => r.name), ["Cy", "Zed", "Bo", "Ann"]);
  assert.deepEqual(sortRows(list(), "high", false).map((r) => r.name), ["Cy", "Bo", "Ann", "Zed"]);
});

test("roster list: behind pace with no sort puts the biggest gap first", () => {
  assert.deepEqual(sortRows([s("A", 9, 8), s("B", 9, 1)], "", true).map((r) => r.name), ["B", "A"]);
});

test("roster list: no grade has its own key", () => {
  assert.equal(gradeKey({ grade: null }), "none");
  assert.equal(gradeKey({ grade: 10 }), "10");
});

test("csv: cells that start like formulas get an apostrophe and quotes are escaped", () => {
  assert.equal(csvCell("=HYPERLINK(1)"), "'=HYPERLINK(1)");
  assert.equal(csvCell("+1"), "'+1");
  assert.equal(csvCell("-2"), "'-2");
  assert.equal(csvCell("@x"), "'@x");
  assert.equal(csvCell('Lee, "Bo"'), '"Lee, ""Bo"""');
  assert.equal(csvCell(3.5), "3.5");
});

test("csv: one line per student with met goal, and the term in the filename", () => {
  const { filename, text } = hoursCsv([s("Kai Okoye", 10, 12.345), s("=Bad", null, 2)], "Fall 2026");
  assert.equal(filename, "hours-fall-2026.csv");
  assert.equal(text, "Name,Grade,Hours,Goal,Met goal\r\nKai Okoye,10,12.35,10,Yes\r\n'=Bad,,2,10,No\r\n");
  assert.equal(hoursCsv([], "").filename, "hours.csv");
});
