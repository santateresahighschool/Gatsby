import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { currentCode, needsSync, phase, prepare, serverTime, shiftTimer, stopwatch } from "./clock.ts";

const T = Date.parse("2026-12-18T23:00:00Z"); // a window boundary (divisible by 30s)
const iso = (ms: number) => new Date(ms).toISOString();
const payload = (now: number) => ({
  serverNow: iso(now),
  windowSeconds: 30,
  opensAt: iso(T - 15 * 60_000),
  startsAt: iso(T),
  endsAt: iso(T + 2 * 3600_000),
  codes: [0, 1, 2].map((i) => ({ code: `c${i}`, from: iso(T + i * 30_000), until: iso(T + (i + 1) * 30_000) })),
});

test("a device clock five minutes fast still shows the server's code", () => {
  const device = T + 5 * 60_000 + 4_000;
  const p = prepare(payload(T + 4_000), device - 100, device + 100);
  assert.equal(Math.round(p.offset), -5 * 60_000);
  assert.equal(currentCode(p, serverTime(p, device))?.code, "c0");
});

test("the round trip is split, so a slow reply moves the clock by half its delay at most", () => {
  const p = prepare(payload(T + 10_000), T + 8_000, T + 12_000);
  assert.equal(p.offset, 0);
});

test("a paused shift reads as paused while open, and still ends on time", () => {
  const paused = prepare({ ...payload(T), paused: true, codes: [] }, T, T);
  assert.equal(phase(paused, T + 60_000), "paused");
  assert.equal(phase(paused, T - 20 * 60_000), "early");
  assert.equal(phase(paused, T + 3 * 3600_000), "ended");
  assert.equal(currentCode(paused, T + 60_000), null);
  assert.equal(phase(prepare(payload(T), T, T), T + 60_000), "open");
});

test("codes change on the dot from what is prepared, with no fetch", () => {
  const p = prepare(payload(T), T, T);
  assert.equal(currentCode(p, T + 29_999)?.code, "c0");
  assert.equal(currentCode(p, T + 30_000)?.code, "c1");
  assert.equal(currentCode(p, T + 89_999)?.code, "c2");
  assert.equal(currentCode(p, T + 90_000), null);
});

test("sync is asked for before the last prepared code is on screen, and not outside the shift", () => {
  const p = prepare(payload(T), T, T);
  assert.equal(needsSync(p, T + 1_000), false);
  assert.equal(needsSync(p, T + 31_000), true);
  assert.equal(needsSync(p, T + 100_000), true);
  assert.equal(needsSync(p, T + 3 * 3600_000), false);
});

test("phase follows the check-in window, not the shift start", () => {
  const p = prepare(payload(T), T, T);
  assert.equal(phase(p, T - 20 * 60_000), "early");
  assert.equal(phase(p, T - 10 * 60_000), "open");
  assert.equal(phase(p, T + 2 * 3600_000 + 1), "ended");
});

test("the shift timer counts down, then up, then stops at the shift's length", () => {
  const p = prepare(payload(T), T, T);
  assert.deepEqual(shiftTimer(p, T - 65_000), { label: "Starts in", value: "1:05" });
  assert.deepEqual(shiftTimer(p, T + 3_725_000), { label: "Elapsed", value: "1:02:05" });
  assert.deepEqual(shiftTimer(p, T + 9 * 3600_000), { label: "Shift ran", value: "2:00:00" });
  assert.equal(stopwatch(-5), "0:00");
});

test("a countdown never shows 0:00 before it ends", () => {
  assert.equal(stopwatch(400, true), "0:01");
  assert.equal(stopwatch(1_000, true), "0:01");
  assert.equal(stopwatch(0, true), "0:00");
  assert.equal(stopwatch(400), "0:00");
});
