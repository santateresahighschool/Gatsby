import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { reviewLine, setupDone, setupProgress, stillArriving } from "./setup-steps.ts";

const base = { staff: 1, waiting: 0, studentsIn: 0, canvas: false };

test("setup: counts only the three required steps and names the next one", () => {
  assert.deepEqual(setupProgress(setupDone(base, 0, 0)), { done: 0, total: 3, now: "students", finished: false });
  assert.deepEqual(setupProgress(setupDone(base, 20, 0)), { done: 1, total: 3, now: "shift", finished: false });
  assert.deepEqual(setupProgress(setupDone(base, 20, 1)), { done: 2, total: 3, now: "share", finished: false });
});

test("setup: once students, shift and share are done the list is finished, Canvas and staff or not", () => {
  const p = setupProgress(setupDone({ ...base, studentsIn: 1 }, 20, 1));
  assert.deepEqual(p, { done: 3, total: 3, now: undefined, finished: true });
});

test("setup: the list stays for the second wave until the whole roster has joined", () => {
  assert.equal(stillArriving({ ...base, studentsIn: 0 }, 20), false);
  assert.equal(stillArriving({ ...base, studentsIn: 5 }, 20), true);
  assert.equal(stillArriving({ ...base, studentsIn: 20 }, 20), false);
});

test("review line: names the count and agrees with one", () => {
  assert.equal(reviewLine(1), "1 hour request to review.");
  assert.equal(reviewLine(17), "17 hour requests to review.");
});
