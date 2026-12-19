import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { throttledWords } from "./throttle-words.ts";

test("a throttled request names the time it lifts", () => {
  assert.match(throttledWords("2027-01-24T20:42:00Z"), /^Too many codes\. Try again at \d{1,2}:\d{2}\s?[AP]M\.$/);
});

test("without a usable time it says later", () => {
  assert.equal(throttledWords(), "Too many codes. Try again later.");
  assert.equal(throttledWords("not a date"), "Too many codes. Try again later.");
});
