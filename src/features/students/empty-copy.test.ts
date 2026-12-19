import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { noRowsLine } from "./empty-copy.ts";

test("students: an empty Behind pace list says everyone is on pace", () => {
  assert.equal(noRowsLine(true, false), "Everyone is on pace.");
});

test("students: a search, grade or group that finds nobody still says no match", () => {
  assert.equal(noRowsLine(true, true), "No students match.");
  assert.equal(noRowsLine(false, true), "No students match.");
  assert.equal(noRowsLine(false, false), "No students match.");
});
