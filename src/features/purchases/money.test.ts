import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { formatDollars, parseDollars } from "./money.ts";

test("parseDollars: whole dollars, cents, a dollar sign and commas become cents", () => {
  assert.equal(parseDollars("12.50"), 1250);
  assert.equal(parseDollars("12.5"), 1250);
  assert.equal(parseDollars("12"), 1200);
  assert.equal(parseDollars(" $1,200.05 "), 120005);
  assert.equal(parseDollars("0.01"), 1);
  assert.equal(parseDollars("1000000"), 100_000_000);
});

test("parseDollars: refuses what the request RPC would refuse", () => {
  for (const bad of ["", "  ", "0", "0.00", "-5", "-0.50", "12.505", "1000000.01", "1000001", "abc", "1.2.3", ".5", "5."]) {
    assert.equal(parseDollars(bad), null, bad);
  }
});

test("formatDollars: always two decimals, with thousands separators", () => {
  assert.equal(formatDollars(1250), "$12.50");
  assert.equal(formatDollars(5), "$0.05");
  assert.equal(formatDollars(120000), "$1,200.00");
  assert.equal(formatDollars(100_000_000), "$1,000,000.00");
});
