import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { dragSpan, holdSpan, minuteAt } from "./drag.ts";

const TOP = 420; // 7 AM
const BOTTOM = 1260; // 9 PM

test("dragging down covers from the press to the pointer in 15 minute steps", () => {
  assert.deepEqual(dragSpan(900 + 3, 900 + 68, TOP, BOTTOM), { start: 900, end: 975 });
});

test("dragging up gives the same span as dragging down", () => {
  assert.deepEqual(dragSpan(968, 903, TOP, BOTTOM), dragSpan(903, 968, TOP, BOTTOM));
});

test("a span is never shorter than 15 minutes", () => {
  assert.deepEqual(dragSpan(900, 900, TOP, BOTTOM), { start: 900, end: 915 });
});

test("a span stays inside the grid", () => {
  assert.deepEqual(dragSpan(1250, 1400, TOP, BOTTOM), { start: 1245, end: 1260 });
  assert.deepEqual(dragSpan(300, 440, TOP, BOTTOM), { start: 420, end: 450 });
});

test("pixels turn into minutes from the top of the grid", () => {
  assert.equal(minuteAt(52, TOP, 52), 480);
  assert.equal(minuteAt(26, TOP, 52), 450);
});

test("a held finger gets one hour from the step under it, cut at the grid end", () => {
  assert.deepEqual(holdSpan(607, TOP, BOTTOM), { start: 600, end: 660 });
  assert.deepEqual(holdSpan(1250, TOP, BOTTOM), { start: 1245, end: 1260 });
});
