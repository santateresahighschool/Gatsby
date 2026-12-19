import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { CLAIMED, words } from "./errors.ts";

test("a claimed email is one short line that names the real buttons", () => {
  assert.equal(words("email_already_claimed"), CLAIMED);
  assert.match(CLAIMED, /Google or Email me a code/);
  assert.ok(CLAIMED.split(" ").length <= 20);
});
