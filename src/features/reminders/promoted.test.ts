import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { promotedDue, promotedText, PROMOTED_WINDOW } from "./promoted.ts";

const now = new Date("2026-12-18T20:00:00Z");
const start = new Date("2026-12-19T23:00:00Z");
const ago = (ms: number) => new Date(now.getTime() - ms).toISOString();

test("a fresh promotion is due, a signup that was never promoted is not", () => {
  assert.equal(promotedDue(ago(60_000), start, now), true);
  assert.equal(promotedDue(null, start, now), false);
});

test("a promotion older than the window or for a shift already started is not announced", () => {
  assert.equal(promotedDue(ago(PROMOTED_WINDOW), start, now), true);
  assert.equal(promotedDue(ago(PROMOTED_WINDOW + 1), start, now), false);
  assert.equal(promotedDue(ago(60_000), new Date(now.getTime() - 1), now), false);
});

test("a promotion is held in the quiet hours and goes out once they end", () => {
  assert.equal(promotedDue(ago(60_000), start, now, true), false);
  assert.equal(promotedDue(ago(60_000), start, now, false), true);
  const morning = new Date(now.getTime() + 11 * 3_600_000);
  assert.equal(promotedDue(ago(60_000), start, morning, false), true);
  assert.equal(promotedDue(ago(60_000), start, new Date(now.getTime() + 13 * 3_600_000), false), false);
});

test("text names the shift and the day and time in school time", () => {
  assert.deepEqual(promotedText("Help desk", start, "America/Los_Angeles", "Rm 204"), { title: "You got a spot: Help desk Sat 3:00 PM", body: "Rm 204" });
  assert.equal(promotedText("Help desk", start, "America/Los_Angeles").body, "");
});
