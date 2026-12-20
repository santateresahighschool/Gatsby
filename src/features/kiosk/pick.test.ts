import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { pickKiosk } from "./pick.ts";

const s = (id: string, date: string, start: string, end: string, qr = true) => ({ id, date, start, end, qr });
const now = { date: "2026-12-18", time: "13:15" };

test("a shift in progress opens straight away", () => {
  assert.deepEqual(pickKiosk([s("a", "2026-12-18", "13:00", "14:00")], now), { open: "a" });
});

// The bug Josh hit: no shift in progress used to redirect /kiosk back to /teacher, so the Kiosk button did nothing.
test("with nothing in progress it lists what is still ahead instead of leaving", () => {
  const shifts = [
    s("past", "2026-12-18", "07:03", "08:03"),
    s("later", "2026-12-18", "15:00", "17:00"),
    s("monday", "2026-12-21", "06:45", "08:00"),
    s("yesterday", "2026-12-17", "15:00", "16:30"),
  ];
  assert.deepEqual(pickKiosk(shifts, now), { choices: [shifts[1], shifts[2]] });
});

test("shifts without a QR code never open the kiosk", () => {
  assert.deepEqual(pickKiosk([s("a", "2026-12-18", "13:00", "14:00", false)], now), { choices: [] });
});

test("the list is in start order and capped", () => {
  const shifts = ["2026-12-25", "2026-12-19", "2026-12-22"].map((d, i) => s(String(i), d, "10:00", "11:00"));
  assert.deepEqual(pickKiosk(shifts, now, 2), { choices: [shifts[1], shifts[2]] });
});

test("two shifts in progress at once list both instead of opening one", () => {
  const shifts = [s("a", "2026-12-18", "13:00", "14:00"), s("b", "2026-12-18", "12:30", "15:00")];
  assert.deepEqual(pickKiosk(shifts, now), { choices: [shifts[1], shifts[0]] });
});

// A shift ending at 8:00 and another starting at 8:00 in the room: at 8:00 sharp the ended screen is handed the next one.
test("back-to-back shifts: at the hand-over the new one is the one in progress", () => {
  const shifts = [s("first", "2026-12-18", "07:00", "08:00"), s("second", "2026-12-18", "08:00", "09:00")];
  assert.deepEqual(pickKiosk(shifts, { date: "2026-12-18", time: "08:00" }), { open: "second" });
  assert.deepEqual(pickKiosk(shifts, { date: "2026-12-18", time: "07:59" }), { open: "first" });
});
