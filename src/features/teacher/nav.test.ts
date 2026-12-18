import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { CAP, backTarget, parentOf, routeOf, step } from "./nav-tree.ts";

test("route tree: detail routes name their parent, sections are roots", () => {
  assert.equal(routeOf("/teacher/students/st-1")?.id, "student");
  assert.equal(parentOf("/teacher/students/st-1")?.path, "/teacher/students");
  assert.equal(parentOf("/teacher/signups?shift=sh-1&view=all")?.id, "signups");
  for (const root of ["/teacher", "/teacher/calendar", "/teacher/signups?view=all", "/teacher/review", "/teacher/students?q=ma", "/teacher/purchases", "/teacher/settings"]) {
    assert.ok(routeOf(root), root);
    assert.equal(parentOf(root), undefined, root);
  }
});

test("stack: pushes, pops back, and filters replace", () => {
  let s: string[] = [];
  s = step(s, { kind: "push", url: "/teacher/students" });
  s = step(s, { kind: "push", url: "/teacher/students?q=ma" });
  assert.deepEqual(s, ["/teacher/students?q=ma"]);
  s = step(s, { kind: "push", url: "/teacher/students/st-1" });
  assert.deepEqual(s, ["/teacher/students?q=ma", "/teacher/students/st-1"]);
  s = step(s, { kind: "pop", url: "/teacher/students?q=ma" });
  assert.deepEqual(s, ["/teacher/students?q=ma"]);
  s = step(s, { kind: "replace", url: "/teacher/calendar" });
  assert.deepEqual(s, ["/teacher/calendar"]);
});

test("stack: same URL is a no-op and the trail is capped", () => {
  let s = ["/teacher"];
  assert.equal(step(s, { kind: "push", url: "/teacher" }), s);
  for (let i = 0; i < CAP + 10; i++) s = step(s, { kind: "push", url: `/teacher/students/st-${i}` });
  assert.equal(s.length, CAP);
});

test("back: history first, else the parent's last place, else its root", () => {
  const fromCal = ["/teacher/calendar", "/teacher/signups?shift=sh-1&view=all"];
  assert.deepEqual(backTarget(fromCal, fromCal[1]), { history: true, url: "/teacher/calendar", label: "Calendar" });
  assert.deepEqual(backTarget(["/teacher/students/st-1"], "/teacher/students/st-1"), { history: false, url: "/teacher/students", label: "Students" });
  assert.equal(backTarget(["/teacher/students"], "/teacher/students"), null);
});
