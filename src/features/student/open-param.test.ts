import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { isGone, withoutOpen } from "./open-param.ts";

test("the address keeps ?open while that sheet is showing", () => {
  assert.equal(withoutOpen("/shifts?open=a1", "a1"), null);
  assert.equal(withoutOpen("/shifts", null), null);
});

test("closing or switching sheets drops ?open and keeps the rest", () => {
  assert.equal(withoutOpen("/shifts?open=a1", null), "/shifts");
  assert.equal(withoutOpen("/shifts?open=a1", "b2"), "/shifts");
  assert.equal(withoutOpen("/shifts?x=1&open=a1#top", null), "/shifts?x=1#top");
});

test("a link to a shift that is not upcoming is gone", () => {
  assert.equal(isGone("zzz", ["a1", "b2"]), true);
  assert.equal(isGone("a1", ["a1", "b2"]), false);
  assert.equal(isGone(undefined, ["a1"]), false);
});
