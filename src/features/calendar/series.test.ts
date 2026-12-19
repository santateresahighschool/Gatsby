import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { SERIES, expand, headsUp, preview, span } from "./series.ts";

test("a series makes the shifts its label promises", () => {
  assert.deepEqual(expand("2026-12-24", "none"), ["2026-12-24"]);
  assert.equal(expand("2026-12-24", "weekly").length, 4);
  assert.deepEqual(expand("2026-12-24", "tuth"), ["2026-12-24", "2026-12-29", "2026-12-31", "2027-01-05", "2027-01-07", "2027-01-12"]);
  assert.equal(expand("2026-12-21", "tuth").length, 6);
  assert.match(SERIES[1].label, /4 shifts/);
  assert.match(SERIES[2].label, /6 shifts/);
});

test("preview names three dates and counts the rest", () => {
  assert.equal(preview(expand("2026-12-24", "tuth")), "Dec 24, 29, 31 and 3 more");
  assert.equal(preview(["2026-12-29", "2027-01-05"]), "Dec 29, Jan 5");
  assert.equal(preview(["2026-12-24"]), "Dec 24");
});

test("span gives the first and last date", () => {
  assert.equal(span(expand("2026-12-24", "tuth")), "Dec 24 to Jan 12");
});

test("heads-up covers no-school and minimum days together", () => {
  assert.equal(headsUp([], []), null);
  assert.equal(headsUp(["2026-12-31"], []), "Heads up: Thu Dec 31 is a no-school day.");
  assert.equal(headsUp(["2026-12-31"], ["2027-01-05"]), "Heads up: Thu Dec 31 is a no-school day; Tue Jan 5 is a minimum day.");
  assert.equal(headsUp(["2026-12-24", "2026-12-31"], []), "Heads up: Thu Dec 24, Thu Dec 31 are no-school days.");
});
