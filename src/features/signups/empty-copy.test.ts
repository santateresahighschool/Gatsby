import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { emptyLine } from "./empty-copy.ts";

test("signups: each tab says what it is missing", () => {
  assert.equal(emptyLine("attention", false), "Nothing needs attention.");
  assert.equal(emptyLine("upcoming", false), "No upcoming signups.");
  assert.equal(emptyLine("missing", false), "Nobody is missing a check-out.");
  assert.equal(emptyLine("all", false), "No signups yet.");
});

test("signups: a shift filter keeps the plain line", () => {
  assert.equal(emptyLine("attention", true), "No signups here.");
});
