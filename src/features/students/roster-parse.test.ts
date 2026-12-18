import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { parseRoster } from "./roster-parse.ts";

test("first, last, email, grade headers", () => {
  const rows = parseRoster("First,Last,Email,Grade\nAna,Ruiz,ana@x.org,Grade 11\nBen,Cho,ben@x.org,12th\n");
  assert.deepEqual(rows, [
    { name: "Ana Ruiz", email: "ana@x.org", grade: "11" },
    { name: "Ben Cho", email: "ben@x.org", grade: "12" },
  ]);
});

test("tab separated text pasted from Sheets, with a BOM", () => {
  const rows = parseRoster("﻿Student Name\tStudent Email\tGrade Level\nAna Ruiz\tana@x.org\t9");
  assert.deepEqual(rows, [{ name: "Ana Ruiz", email: "ana@x.org", grade: "9" }]);
});

test("quoted comma name flips to first last", () => {
  const rows = parseRoster('Name,Email,Grade\n"Ruiz, Ana",ana@x.org,10');
  assert.equal(rows[0].name, "Ana Ruiz");
});

test("no header: columns found by the @", () => {
  const rows = parseRoster("Ana Ruiz,ana@x.org,10\r\nBen Cho,ben@x.org,11\r\n");
  assert.deepEqual(rows.map((r) => [r.name, r.email, r.grade]), [["Ana Ruiz", "ana@x.org", "10"], ["Ben Cho", "ben@x.org", "11"]]);
});

test("blank lines are skipped and a missing grade stays empty", () => {
  const rows = parseRoster("Name,Email\nAna,ana@x.org\n\n,\n");
  assert.deepEqual(rows, [{ name: "Ana", email: "ana@x.org", grade: "" }]);
});

test("empty text", () => assert.deepEqual(parseRoster("  "), []));
