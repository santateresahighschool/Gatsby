import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { shortLink } from "./poster.ts";

test("the short link drops the scheme and trailing slash", () => {
  assert.equal(shortLink("https://ourgatsby.com/join/Ab3-x_9Qk"), "ourgatsby.com/join/Ab3-x_9Qk");
  assert.equal(shortLink("http://localhost:3000/join/abcd1234/"), "localhost:3000/join/abcd1234");
  assert.equal(shortLink("  ourgatsby.com/join/abcd1234 "), "ourgatsby.com/join/abcd1234");
});
