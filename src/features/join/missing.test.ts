import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { missing } from "./missing.ts";

test("the name comes first, then the grade", () => {
  assert.equal(missing("", true, null, false), "name");
  assert.equal(missing(" a ", true, 10, false), "name");
  assert.equal(missing("Ana Ruiz", true, null, false), "grade");
});

test("a ready form, a staff join and a member have nothing missing", () => {
  assert.equal(missing("Ana Ruiz", true, 9, false), null);
  assert.equal(missing("Mr Pham", false, null, false), null);
  assert.equal(missing("", false, null, true), null);
});
