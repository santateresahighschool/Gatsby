import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { catchUpLine, goalLine, leadLine } from "./board-text.ts";

test("catchUpLine names a place, never a person", () => {
  assert.equal(catchUpLine(5.5, 2), "5.5 h to reach place 2");
  assert.equal(catchUpLine(0.5, 7), "0.5 h to reach place 7");
});

test("catchUpLine stays quiet when there is no gap or the gap is too big to chase", () => {
  assert.equal(catchUpLine(0, 2), null);
  assert.equal(catchUpLine(-1, 2), null);
  assert.equal(catchUpLine(NaN, 2), null);
  assert.equal(catchUpLine(10, 2), "10.0 h to reach place 2");
  assert.equal(catchUpLine(10.1, 2), null);
});

test("leadLine tells the leader their lead or the tie, and stays quiet otherwise", () => {
  assert.equal(leadLine("1", 14, 11.5), "You lead by 2.5 h");
  assert.equal(leadLine("=1", 14, 14), "Tied for first");
  assert.equal(leadLine("1", 14, undefined), null);
  assert.equal(leadLine("3", 14, 2), null);
  assert.equal(leadLine("=1", 0, 0), null);
});

test("goalLine says how far to the goal, and stops at done", () => {
  assert.equal(goalLine(14, 30), "14.0 of 30 h");
  assert.equal(goalLine(2.25, 7.5), "2.3 of 7.5 h");
  assert.equal(goalLine(30, 30), "Goal reached");
  assert.equal(goalLine(0, 30), null);
  assert.equal(goalLine(5, 0), null);
});
