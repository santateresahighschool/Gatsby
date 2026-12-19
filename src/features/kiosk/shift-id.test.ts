import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { isShiftId } from "./shift-id.ts";

test("a uuid is a shift id", () => {
  assert.equal(isShiftId("00000000-0000-0000-0000-000000000000"), true);
  assert.equal(isShiftId("3F2504E0-4F89-41D3-9A0C-0305E82C3301"), true);
});

test("a mistyped, truncated or padded id is not", () => {
  for (const s of ["zz", "", "3f2504e0-4f89-41d3-9a0c", "3f2504e0-4f89-41d3-9a0c-0305e82c3301x", " 00000000-0000-0000-0000-000000000000"]) assert.equal(isShiftId(s), false, s);
});
