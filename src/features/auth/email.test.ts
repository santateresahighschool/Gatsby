import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { cleanCode, cleanNext, normalizeEmail, offShape, safeNext, suggestEmail } from "./email.ts";

test("pasted codes keep only the digits", () => {
  assert.equal(cleanCode("Your code is 482 913"), "482913");
  assert.equal(cleanCode("482-913-77"), "482913");
});

test("emails are trimmed, lowercased and lose a trailing dot", () => {
  assert.equal(normalizeEmail("  JSmith@Students.ESUHSD.org. "), "jsmith@students.esuhsd.org");
});

const D = ["students.esuhsd.org", "esuhsd.org"];

test("domain slips and bare usernames get a suggestion", () => {
  assert.equal(suggestEmail("jsmith@student.esuhsd.org", D), "jsmith@students.esuhsd.org");
  assert.equal(suggestEmail("jsmith@students.esusd.org", D), "jsmith@students.esuhsd.org");
  assert.equal(suggestEmail("jsmith@esuhsd.com", D), "jsmith@esuhsd.org");
  assert.equal(suggestEmail("jsmith@gmail.con", D), "jsmith@gmail.com");
  assert.equal(suggestEmail("jsmith", D), "jsmith@students.esuhsd.org");
});

test("correct and unrelated addresses get no suggestion", () => {
  assert.equal(suggestEmail("jsmith@students.esuhsd.org", D), null);
  assert.equal(suggestEmail("coach@esuhsd.org", D), null);
  assert.equal(suggestEmail("someone@gmail.com", D), null);
  assert.equal(suggestEmail("", D), null);
});

test("with no school domains a bare username gets no suggestion", () => {
  assert.equal(suggestEmail("jsmith", []), null);
});

test("next must be a same-origin path", () => {
  assert.equal(cleanNext("//evil.com"), null);
  assert.equal(cleanNext("https://evil.com"), null);
  assert.equal(cleanNext("/\\evil.com"), null);
  assert.equal(cleanNext("/shifts?shift=1"), "/shifts?shift=1");
});

test("next falls back to the role home when the role may not open it", () => {
  assert.equal(safeNext("//evil.com", "/shifts"), "/shifts");
  assert.equal(safeNext("/teacher/review", "/shifts"), "/shifts");
  assert.equal(safeNext("/join/abc_DEF-123", "/not-on-roster?why=pending"), "/join/abc_DEF-123");
  assert.equal(safeNext("/join/abc/../x", "/not-on-roster?why=pending"), "/not-on-roster?why=pending");
  assert.equal(safeNext("/teacher/review", "/teacher"), "/teacher/review");
  assert.equal(safeNext("/shifts", "/not-on-roster?why=pending"), "/not-on-roster?why=pending");
  assert.equal(safeNext("/start", "/not-on-roster?why=domain_not_allowed"), "/start");
  assert.equal(safeNext("/start?from=canvas-hours", "/not-on-roster?why=domain_not_allowed"), "/start?from=canvas-hours");
  assert.equal(safeNext("/start", "/shifts"), "/shifts");
  assert.equal(safeNext("/start", "/teacher"), "/start");
});

const SHAPES = { "students.esuhsd.org": "^[a-z]+[0-9]{4}$" };

test("a student address that misses its school's shape is flagged, never blocked", () => {
  assert.equal(offShape("smithjo1234@students.esuhsd.org", SHAPES), false);
  assert.equal(offShape("  SmithJo1234@Students.ESUHSD.org ", SHAPES), false);
  assert.equal(offShape("jsmith@students.esuhsd.org", SHAPES), true);
  assert.equal(offShape("smithjo12@students.esuhsd.org", SHAPES), true);
});

test("the shape applies only to the domain that publishes it, and a bad pattern is ignored", () => {
  assert.equal(offShape("coach@esuhsd.org", SHAPES), false);
  assert.equal(offShape("kid@gmail.com", SHAPES), false);
  assert.equal(offShape("jsmith", SHAPES), false);
  assert.equal(offShape("jsmith@students.esuhsd.org", {}), false);
  assert.equal(offShape("jsmith@students.esuhsd.org", { "students.esuhsd.org": "([" }), false);
});
