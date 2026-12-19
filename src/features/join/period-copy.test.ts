import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { words } from "./errors.ts";

test("a bad period says the period is optional and what the buttons are", () => {
  assert.equal(words("bad_period"), "That period isn't right. Pick 1 to 7 or skip it.");
});
