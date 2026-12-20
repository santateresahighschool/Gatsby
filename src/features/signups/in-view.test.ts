import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { inView, unmarkedShifts } from "./in-view.ts";

const row = (shiftId: string, date: string, slot: string, attendance: string) => ({ id: `${shiftId}-${attendance}-${slot}`, shiftId, slot, attendance, shift: { date, end: "15:00" } }) as never;
// Today is 2026-12-18 after 15:00, so every shift on or before it is over.
const over = (date: string) => date <= "2026-12-18";

test("Upcoming keeps a recently ended shift while confirmed students are unmarked", () => {
  const rows = [row("a", "2026-12-17", "confirmed", "signed_up"), row("a", "2026-12-17", "confirmed", "present"), row("b", "2026-12-17", "confirmed", "present"), row("c", "2026-12-10", "confirmed", "signed_up"), row("d", "2026-12-17", "waitlist", "signed_up"), row("e", "2026-12-20", "confirmed", "signed_up")];
  const keep = unmarkedShifts(rows, "2026-12-15", over);
  assert.deepEqual([...keep], ["a"]);
  assert.deepEqual(rows.map((r: { shiftId: string }) => inView("upcoming", r as never, over, keep)), [true, true, false, false, false, true]);
});

test("the other tabs ignore the kept shifts", () => {
  const r = row("a", "2026-12-17", "confirmed", "signed_up");
  assert.equal(inView("attention", r, over, new Set(["a"])), false);
  assert.equal(inView("all", r, over, new Set()), true);
});
