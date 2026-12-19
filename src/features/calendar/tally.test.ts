import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { tallyByShift } from "./tally.ts";

test("counts present marks and rows waiting for review per shift", () => {
  const t = tallyByShift([
    { shiftId: "a", attendance: "present" },
    { shiftId: "a", attendance: "present" },
    { shiftId: "a", attendance: "review" },
    { shiftId: "a", attendance: "missing_checkout" },
    { shiftId: "a", attendance: "absent" },
    { shiftId: "b", attendance: "present" },
  ]);
  assert.deepEqual(t.get("a"), { done: 2, review: 2 });
  assert.deepEqual(t.get("b"), { done: 1, review: 0 });
  assert.equal(t.get("c"), undefined);
});
