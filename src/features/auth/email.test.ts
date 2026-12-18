import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { cleanCode, cleanNext, normalizeEmail, safeNext, suggestEmail } from "./email.ts";

test("pasted codes keep only the digits", () => {
  assert.equal(cleanCode("Your code is 482 913"), "482913");
  assert.equal(cleanCode("482-913-77"), "482913");
});

test("emails are trimmed, lowercased and lose a trailing dot", () => {
  assert.equal(normalizeEmail("  JSmith@Students.ESUHSD.org. "), "jsmith@students.esuhsd.org");
});

test("domain slips and bare usernames get a suggestion", () => {
  assert.equal(suggestEmail("jsmith@student.esuhsd.org"), "jsmith@students.esuhsd.org");
  assert.equal(suggestEmail("jsmith@students.esusd.org"), "jsmith@students.esuhsd.org");
  assert.equal(suggestEmail("jsmith@esuhsd.com"), "jsmith@esuhsd.org");
  assert.equal(suggestEmail("jsmith@gmail.con"), "jsmith@gmail.com");
  assert.equal(suggestEmail("jsmith"), "jsmith@students.esuhsd.org");
});

test("correct and unrelated addresses get no suggestion", () => {
  assert.equal(suggestEmail("jsmith@students.esuhsd.org"), null);
  assert.equal(suggestEmail("coach@esuhsd.org"), null);
  assert.equal(suggestEmail("someone@gmail.com"), null);
  assert.equal(suggestEmail(""), null);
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
  assert.equal(safeNext("/teacher/review", "/teacher"), "/teacher/review");
  assert.equal(safeNext("/shifts", "/not-on-roster?why=pending"), "/not-on-roster?why=pending");
});
