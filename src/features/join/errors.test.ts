import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { CLAIMED, failedCall, isDeadLink, joinRefusal, words } from "./errors.ts";

test("a claimed email is one short line that names the real buttons", () => {
  assert.equal(words("email_already_claimed"), CLAIMED);
  assert.match(CLAIMED, /Google or Email me a code/);
  assert.ok(CLAIMED.split(" ").length <= 20);
});

test("a call that never landed says what to tap, offline or not", () => {
  assert.equal(failedCall(false, "Join"), "No connection. Check your wifi, then tap Join again.");
  assert.equal(failedCall(true, "Save"), "That didn't go through. Tap Save again.");
});

test("a refused address is told the right fix for the link it used", () => {
  const o = { kind: "student" as const, email: "x@gmail.com", school: "Sths" };
  assert.equal(joinRefusal("domain_not_allowed", "x", o), "x@gmail.com can't join Sths. Use your school email.");
  assert.match(joinRefusal("domain_not_allowed", "x", { ...o, kind: "staff", email: "kid@students.sths.example" }), /Students: ask your adviser for the student link/);
  assert.equal(joinRefusal("bad_grade", "Pick your grade, 9 to 12.", o), "Pick your grade, 9 to 12.");
});

test("only a link_invalid error is a dead link, and its copy tells a typo from a replacement", () => {
  assert.equal(isDeadLink({ message: "link_invalid" }), true);
  assert.equal(isDeadLink({ message: "connection reset" }), false);
  assert.equal(isDeadLink(null), false);
  assert.match(words("link_invalid"), /old or cut off/);
});

test("a grade the school does not offer says so in plain words", () => {
  assert.equal(words("grade_not_offered"), "Pick a grade your school offers.");
});
