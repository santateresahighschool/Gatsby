import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { TOUR_STEPS, selectorFor, tourKey } from "./tour-steps.ts";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { ROUTES } from "../teacher/nav-tree.ts";

test("tour: six steps with unique ids", () => {
  assert.equal(TOUR_STEPS.length, 6);
  assert.equal(new Set(TOUR_STEPS.map((s: { id: string }) => s.id)).size, 6);
});

test("tour: every step opens a real console route", () => {
  const paths = new Set(ROUTES.map((r: { path: string }) => r.path));
  for (const s of TOUR_STEPS) assert.ok(paths.has(s.href), s.href);
});

test("tour: sections behind More anchor to More and carry phone wording", () => {
  for (const s of TOUR_STEPS) {
    const behindMore = ["students", "settings"].includes(s.id);
    assert.equal(!!s.phoneLine, behindMore, s.id);
    assert.equal(selectorFor(s).includes('[aria-label="More"]'), behindMore, s.id);
  }
});

test("tour: the done flag is per person", () => {
  assert.notEqual(tourKey("a"), tourKey("b"));
});
