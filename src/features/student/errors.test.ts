import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { ordinal, reasonOf, retryable, say } from "./errors.ts";

test("every database code maps to its own sentence", () => {
  const codes = ["shift_full", "overlap", "shift_closed", "shift_started", "shift_cancelled", "shift_not_found", "grade_not_allowed", "wrong_audience", "already_signed_up", "signup_not_found", "not_a_student", "already_disputed", "already_credited", "shift_not_started", "waitlisted_cannot_attend"];
  const lines = codes.map((c) => say(reasonOf(c)));
  for (const c of codes) assert.notEqual(reasonOf(c), "error", c);
  assert.equal(new Set(lines).size, codes.length);
  assert.equal(say(reasonOf("shift_full")), "Someone took the last spot.");
});

test("unknown or empty messages are a plain failure, never a raw code", () => {
  for (const m of ["boom", "", null, undefined, "duplicate key value violates unique constraint", "constructor"]) {
    assert.equal(reasonOf(m), "error", String(m));
  }
  assert.equal(say("error"), "Not saved. Try again.");
  assert.equal(say("offline"), "Not saved. You're offline.");
});

test("overlap names the clashing shift when the client knows it", () => {
  assert.equal(say("overlap", "Library shelving, 6:30 – 7:30 PM"), "You're already at Library shelving, 6:30 – 7:30 PM.");
  assert.equal(say("overlap"), "You have another shift then.");
});

test("only network-shaped failures offer a retry", () => {
  assert.equal(retryable("offline"), true);
  assert.equal(retryable("error"), true);
  assert.equal(retryable("overlap"), false);
  assert.equal(retryable("shift_full"), false);
});

test("ordinals read the way people say them", () => {
  assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101, 111].map(ordinal), ["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "23rd", "101st", "111th"]);
});

test("hours errors talk plainly about what counts", () => {
  assert.equal(say("already_credited"), "These hours already count.");
  assert.equal(say("waitlisted_cannot_attend"), "You were on the waitlist, so no hours.");
});
