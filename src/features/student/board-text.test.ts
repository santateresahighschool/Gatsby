import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { catchUpLine } from "./board-text.ts";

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
