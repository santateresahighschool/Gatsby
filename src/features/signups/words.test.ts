import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { refused } from "./words.ts";

test("refused drops rows that already matched and keeps real refusals", () => {
  const skipped = [{ id: "a", reason: "no_change" }, { id: "b", reason: "shift_not_started" }];
  assert.deepEqual(refused(skipped), [{ id: "b", reason: "shift_not_started" }]);
  assert.deepEqual(refused([{ id: "a", reason: "no_change" }]), []);
});
