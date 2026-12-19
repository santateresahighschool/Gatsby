import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { goalShare } from "./goal-share.ts";

test("goalShare is a clamped fraction of the goal", () => {
  assert.equal(goalShare(5, 20), 0.25);
  assert.equal(goalShare(30, 20), 1);
  assert.equal(goalShare(0, 20), 0);
  assert.equal(goalShare(5, 0), 0);
  assert.equal(goalShare(-1, 20), 0);
});
