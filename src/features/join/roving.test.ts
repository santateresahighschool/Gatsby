import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { arrowTarget, tabStop } from "./roving.ts";

test("only the picked option is a Tab stop, or the first when none is picked", () => {
  assert.equal(tabStop(2, 4), 2);
  assert.equal(tabStop(-1, 4), 0);
  assert.equal(tabStop(9, 4), 0);
});

test("arrows step through the options and wrap at both ends", () => {
  assert.equal(arrowTarget("ArrowRight", 0, 4), 1);
  assert.equal(arrowTarget("ArrowDown", 3, 4), 0);
  assert.equal(arrowTarget("ArrowLeft", 0, 4), 3);
  assert.equal(arrowTarget("ArrowUp", 2, 4), 1);
  assert.equal(arrowTarget("Home", 2, 4), 0);
  assert.equal(arrowTarget("End", 0, 4), 3);
});

test("other keys and an empty group do nothing", () => {
  assert.equal(arrowTarget("Enter", 1, 4), null);
  assert.equal(arrowTarget("Tab", 1, 4), null);
  assert.equal(arrowTarget("ArrowRight", 0, 0), null);
});
