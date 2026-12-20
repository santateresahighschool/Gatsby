import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { deviceOf, FRESH_STEPS, isFresh, isStray, lineFor, readSaved, savedStep, stepsFor, routeMet, sameBox, SETTLE_MS, settling, shouldStart, targetsFor, TOUR_STEPS, tourKey } from "./tour-steps.ts";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { ROUTES } from "../teacher/nav-tree.ts";

type Step = (typeof TOUR_STEPS)[number];

test("tour: six steps with unique ids", () => {
  assert.equal(TOUR_STEPS.length, 6);
  assert.equal(new Set(TOUR_STEPS.map((s: Step) => s.id)).size, 6);
});

test("tour: every route a step opens or waits on is a real console route", () => {
  const paths = new Set(ROUTES.map((r: { path: string }) => r.path));
  for (const s of [...TOUR_STEPS, ...FRESH_STEPS] as Step[]) {
    if ("route" in s.done) assert.ok(paths.has(s.done.route), s.id);
    if (s.page) assert.ok(paths.has(s.page), s.id);
  }
});

test("tour: sections behind More anchor to More last and carry phone wording", () => {
  for (const s of [...TOUR_STEPS, ...FRESH_STEPS] as Step[]) {
    assert.equal(targetsFor(s).at(-1)?.includes('[aria-label="More"]') ?? false, !!s.behindMore, s.id);
    if (s.behindMore) assert.ok(s.phoneLine, s.id);
  }
});

test("tour: the done flag is per person and per device type", () => {
  assert.notEqual(tourKey("a", "phone"), tourKey("b", "phone"));
  assert.notEqual(tourKey("a", "phone"), tourKey("a", "desktop"));
  assert.equal(deviceOf(390), "phone");
  assert.equal(deviceOf(1280), "desktop");
});

test("tour: only a press outside the card, the target and the task is stray", () => {
  assert.equal(isStray({ inTour: false, onTarget: false, onTask: false }), true);
  assert.equal(isStray({ inTour: true, onTarget: false, onTask: false }), false);
  assert.equal(isStray({ inTour: false, onTarget: true, onTask: false }), false);
  assert.equal(isStray({ inTour: false, onTarget: false, onTask: true }), false);
});

test("tour: starts on ask, or on a first visit to an empty school that has not seen it", () => {
  const base = { asked: null, done: false, path: "/teacher", shifts: 0, students: 0 };
  assert.equal(shouldStart(base), true);
  assert.equal(shouldStart({ ...base, done: true }), false);
  assert.equal(shouldStart({ ...base, shifts: 2 }), false);
  assert.equal(shouldStart({ ...base, path: "/teacher/review" }), false);
  assert.equal(shouldStart({ ...base, done: true, asked: "start" }), true);
  assert.equal(shouldStart({ ...base, done: true, asked: "1" }), false);
});

test("tour: setup comes before Review, which is last", () => {
  const ids = TOUR_STEPS.map((s: Step) => s.id);
  assert.deepEqual(ids, ["calendar", "shift", "students", "settings", "review", "decide"]);
});

test("tour: an empty Review is never told to swipe or press a card", () => {
  const decide = TOUR_STEPS.find((s: Step) => s.id === "decide") as Step;
  const empty = lineFor(decide, { phone: true, empty: true });
  assert.equal(empty, lineFor(decide, { phone: false, empty: true }));
  assert.doesNotMatch(empty, /swipe|press|\bD\b/i);
  assert.match(lineFor(decide, { phone: true, empty: false }), /Swipe/);
  assert.match(lineFor(decide, { phone: false, empty: false }), /Approve a card with D/);
  const calendar = TOUR_STEPS[0] as Step;
  assert.equal(lineFor(calendar, { phone: true, empty: true }), calendar.phoneLine);
});

test("tour: a step that names a section uses the label the rail and More sheet show", () => {
  const label = (ROUTES as { path: string; label: string }[]).find((r) => r.path === "/teacher/students")?.label;
  assert.equal(label, "People");
  const s = (TOUR_STEPS as Step[]).find((x) => x.id === "students");
  assert.match(s?.line ?? "", /^People /);
  assert.match(s?.phoneLine ?? "", /Tap More, then People\.$/);
  assert.doesNotMatch(`${s?.line} ${s?.phoneLine}`, /Students/);
});

test("tour: the shift step has a spotlight on the New shift control", () => {
  const s = (TOUR_STEPS as Step[]).find((x) => x.id === "shift") as Step;
  assert.deepEqual(targetsFor(s), ['[data-tour="new-shift"]']);
});

test("tour: the ring keeps measuring until a sliding sheet has settled, then stops", () => {
  assert.equal(settling(1000, 1000), true);
  assert.equal(settling(1000 + SETTLE_MS - 1, 1000), true);
  assert.equal(settling(1000 + SETTLE_MS, 1000), false);
  const a = { top: 540, left: 8, width: 374, height: 56 };
  assert.equal(sameBox(a, { ...a }), true);
  assert.equal(sameBox(a, { ...a, top: 774 }), false);
  assert.equal(sameBox(a, null), false);
  assert.equal(sameBox(null, null), true);
});

test("tour: a section step is done on pages inside the section, not on a lookalike path", () => {
  assert.equal(routeMet("/teacher/students", "/teacher/students"), true);
  assert.equal(routeMet("/teacher/students/import", "/teacher/students"), true);
  assert.equal(routeMet("/teacher/students-old", "/teacher/students"), false);
  assert.equal(routeMet("/teacher", "/teacher/students"), false);
  assert.equal(routeMet("/teacher", "/teacher"), true);
  assert.equal(routeMet("/teacher/calendar", "/teacher"), false);
});

test("tour: an empty school walks the setup list and never lands on an empty Review", () => {
  assert.deepEqual(FRESH_STEPS.map((s: Step) => s.id), ["roster", "calendar", "shift", "share"]);
  assert.ok(!FRESH_STEPS.some((s: Step) => "key" in s.done));
  // The last step ends on Today, where the setup list lives, and every step has its own phone wording.
  assert.deepEqual(FRESH_STEPS.at(-1)?.done, { route: "/teacher" });
  for (const s of FRESH_STEPS as Step[]) assert.ok(s.phoneLine, s.id);
  assert.deepEqual(targetsFor(FRESH_STEPS[0]), ['section[aria-label="Set up"] button']);
});

test("tour: which walk runs follows what the school already has, and a reload keeps it", () => {
  assert.equal(isFresh(0, 0), true);
  assert.equal(isFresh(1, 0), false);
  assert.equal(isFresh(0, 3), false);
  assert.equal(stepsFor(true), FRESH_STEPS);
  assert.equal(stepsFor(false), TOUR_STEPS);
  assert.deepEqual(readSaved(savedStep(2, true)), { fresh: true, n: 2 });
  assert.deepEqual(readSaved(savedStep(4, false)), { fresh: false, n: 4 });
  assert.deepEqual(readSaved("3"), { fresh: false, n: 3 });
  assert.equal(readSaved(null), null);
  assert.equal(readSaved("x1"), null);
});
