import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { joinMetadata, joinPitch } from "./meta.ts";

test("a live link previews with the school name and stays out of search", () => {
  const m = joinMetadata({ name: "Santa Teresa High", kind: "student" });
  assert.deepEqual(m.title, { absolute: "Santa Teresa High on Gatsby" });
  assert.equal(m.description, "Sign up for volunteer shifts and track your hours.");
  assert.equal(m.openGraph?.title, "Santa Teresa High on Gatsby");
  assert.deepEqual(m.robots, { index: false, follow: false });
});

test("a dead link names no school", () => {
  const m = joinMetadata(null);
  assert.equal(m.title, "Join");
  assert.equal(m.openGraph, undefined);
  assert.deepEqual(m.robots, { index: false, follow: false });
});

test("a staff link pitches staff, not volunteer sign-ups for students", () => {
  assert.equal(joinPitch("staff"), "Join your school's volunteer shifts as staff.");
  assert.equal(joinPitch("student"), "Sign up for volunteer shifts and track your hours.");
  assert.equal(joinMetadata({ name: "Santa Teresa High", kind: "staff" }).description, joinPitch("staff"));
});
