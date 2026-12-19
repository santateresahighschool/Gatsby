import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { placeLine } from "./place.ts";

test("placeLine joins school, period and groups", () => {
  assert.equal(placeLine({ school: "Santa Teresa High", period: 3, groups: ["ASB exec", "Officers"] }), "Santa Teresa High · Period 3 · ASB exec, Officers");
});

test("placeLine leaves out what a student has not picked", () => {
  assert.equal(placeLine({ school: "Santa Teresa High", period: null, groups: [] }), "Santa Teresa High");
  assert.equal(placeLine({ school: "Santa Teresa High", period: 0, groups: [] }), "Santa Teresa High · Period 0");
  assert.equal(placeLine({ school: "", period: undefined, groups: [" "] }), "");
});
