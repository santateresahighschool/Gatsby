import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { afterRedeem, errorCode, scanCrashTo, fmtDuration, hoursLine, resolveCheckIn, scanError } from "./check-in-result.ts";

const open = { title: "Library shelving", room: "Room 204", inTime: "15:02", minutes: null };
const closed = { ...open, minutes: 90 };

test("no session never shows a success, whatever the URL says", () => {
  assert.deepEqual(resolveCheckIn({}), { kind: "none", live: undefined });
  assert.equal(resolveCheckIn({ r: "in" }).kind, "none");
  assert.equal(resolveCheckIn({ r: "just_in" }).kind, "none");
  assert.equal(resolveCheckIn({ r: "out" }).kind, "none");
  assert.deepEqual(resolveCheckIn({ r: "out", live: "Library shelving" }), { kind: "none", live: "Library shelving" });
});

test("an open session is checked in, even when the link claims a checkout", () => {
  assert.deepEqual(resolveCheckIn({ visit: open }), { kind: "in", title: "Library shelving", room: "Room 204", inTime: "15:02" });
  assert.equal(resolveCheckIn({ r: "out", visit: open }).kind, "in");
});

test("a closed session today is checked out with the minutes earned", () => {
  assert.deepEqual(resolveCheckIn({ r: "out", visit: closed }), { kind: "out", title: "Library shelving", room: "Room 204", minutes: 90 });
  assert.equal(resolveCheckIn({ visit: closed }).kind, "out");
});

test("kiosk error codes become plain words", () => {
  assert.equal(errorCode("error:ticket_expired"), "ticket_expired");
  assert.equal(errorCode("error:<script>"), "unknown");
  assert.equal(errorCode("in"), null);
  assert.equal(errorCode(undefined), null);
  const r = resolveCheckIn({ r: "error:ticket_expired" });
  assert.deepEqual(r, { kind: "error", message: "This code expired. Point your camera at the screen and scan again.", action: "retry", live: undefined });
  assert.equal(resolveCheckIn({ r: "error:ticket_used", visit: open }).kind, "in");
  const unknown = resolveCheckIn({ r: "error:weird_thing" });
  assert.equal(unknown.kind === "error" && unknown.message, "That scan didn't go through. Scan the screen again.");
});

test("durations read like a person says them", () => {
  assert.equal(fmtDuration(90), "1 h 30 min");
  assert.equal(fmtDuration(120), "2 h");
  assert.equal(fmtDuration(45), "45 min");
  assert.equal(fmtDuration(0.4), "0 min");
  assert.equal(fmtDuration(-3), "0 min");
});

test("every scan failure the database can return has its own plain line", () => {
  const lines: Record<string, string> = {
    wrong_room: "This is the wrong room for your shift.",
    shift_full: "This shift is full.",
    overlap: "You already have a shift at this time.",
    grade_not_allowed: "This shift isn't open to your grade.",
    device_in_use: "This phone already checked someone in.",
  };
  for (const [code, line] of Object.entries(lines)) {
    assert.equal(scanError(code), line);
    const r = resolveCheckIn({ r: `error:${code}` });
    assert.deepEqual(r, { kind: "error", message: line, action: ["wrong_room", "device_in_use"].includes(code) ? "done" : "find", live: undefined });
  }
});

test("a failed scan after a finished shift shows the error, not a checkout", () => {
  const r = resolveCheckIn({ r: "error:not_signed_up", visit: closed, live: "Bake sale" });
  assert.deepEqual(r, { kind: "error", message: "Not on this shift. Ask your adviser.", action: "find", live: "Bake sale" });
  assert.equal(resolveCheckIn({ r: "error:wrong_room", visit: closed }).kind, "error");
  // A plain visit or a successful scan still shows the checkout, and so does a repeat of the code that did the checkout.
  assert.equal(resolveCheckIn({ visit: closed }).kind, "out");
  assert.equal(resolveCheckIn({ r: "out", visit: closed }).kind, "out");
  assert.equal(resolveCheckIn({ r: "error:ticket_used", visit: closed }).kind, "out");
  // An open session still wins over any error.
  assert.equal(resolveCheckIn({ r: "error:not_signed_up", visit: open }).kind, "in");
});

test("the error button matches the fix: scan again, find another shift, or just leave", () => {
  const action = (code: string, next?: { title: string; opens: string }) => {
    const r = resolveCheckIn({ r: `error:${code}`, next });
    return r.kind === "error" ? r.action : null;
  };
  for (const code of ["bad_code", "ticket_expired", "ticket_used", "rate_limited", "offline", "weird_thing"]) assert.equal(action(code), "retry", code);
  for (const code of ["not_signed_up", "overlap", "shift_full", "grade_not_allowed", "no_shift"]) assert.equal(action(code), "find", code);
  for (const code of ["paused", "no_word", "wrong_room", "device_in_use", "waitlisted"]) assert.equal(action(code), "done", code);
  // Too early for my own shift is a wait, not a shift to find.
  assert.equal(action("no_shift", { title: "Library shelving", opens: "3:15 PM" }), "done");
  for (const code of ["bad_code", "ticket_expired", "ticket_used"]) assert.match(scanError(code), /camera/);
});

test("a second shift the same day shows its picture, not the first shift's checkout", () => {
  const first = { ...closed, shiftId: "s1" };
  // Shift 2 is live and I have not checked in: no stale "Checked out".
  assert.deepEqual(resolveCheckIn({ visit: first, live: "Bake sale", liveId: "s2" }), { kind: "none", live: "Bake sale" });
  assert.deepEqual(resolveCheckIn({ visit: first, r: "error:wrong_word", live: "Bake sale", liveId: "s2" }).kind, "error");
  // The same shift still shows its checkout, and so does a visit with no live shift.
  assert.equal(resolveCheckIn({ visit: first, live: "Library shelving", liveId: "s1" }).kind, "out");
  assert.equal(resolveCheckIn({ visit: first }).kind, "out");
  // An open session on shift 2 still wins.
  assert.equal(resolveCheckIn({ visit: { ...open, shiftId: "s2" }, liveId: "s2" }).kind, "in");
});

test("scanning before check-in opens says when the student's own shift opens", () => {
  const next = { title: "Library shelving", opens: "3:15 PM" };
  const r = resolveCheckIn({ r: "error:no_shift", next });
  assert.deepEqual(r, { kind: "error", message: "Check-in for Library shelving opens at 3:15 PM.", action: "done", live: undefined });
  assert.equal(resolveCheckIn({ r: "error:no_shift" }).kind === "error" && scanError("no_shift"), "No shift is open here right now.");
  // Other errors keep their own line even when a later shift exists.
  const wrong = resolveCheckIn({ r: "error:wrong_room", next });
  assert.equal(wrong.kind === "error" && wrong.message, "This is the wrong room for your shift.");
});

test("a student with no active roster row finishes joining instead of losing the scan", () => {
  const miss = "/check-in?r=error:not_allowed";
  assert.deepEqual(afterRedeem(miss, null), { to: "/not-on-roster?why=scan", keepTicket: true });
  assert.deepEqual(afterRedeem(miss, { status: "pending" }), { to: "/not-on-roster?why=pending", keepTicket: true });
  // An active student whose code is for another school sees the plain error, and the ticket is spent.
  assert.deepEqual(afterRedeem(miss, { status: "active" }), { to: miss, keepTicket: false });
  assert.deepEqual(afterRedeem("/check-in?r=in", null), { to: "/check-in?r=in", keepTicket: false });
  assert.deepEqual(afterRedeem("/check-in?r=error:ticket_expired", null), { to: "/check-in?r=error:ticket_expired", keepTicket: false });
});

test("a scan whose database call threw lands on a page that says so, never a bare 500", () => {
  assert.equal(scanCrashTo(true), "/check-in?r=error:unknown");
  assert.equal(scanCrashTo(false), "/sign-in?notice=scan");
  assert.equal(errorCode(scanCrashTo(true).split("?r=")[1]), "unknown");
});

test("a school with no hours goal never reads '0 h of 0 h'", () => {
  assert.equal(hoursLine("3 h 30 m", 25), "3 h 30 m of 25 h");
  assert.equal(hoursLine("3 h 30 m", 0), "3 h 30 m this term");
});

test("an adviser who scans a kiosk code is told there is nothing to check in, not sent to ask their adviser", () => {
  assert.deepEqual(resolveCheckIn({ r: "error:not_signed_up", role: "staff" }), { kind: "adviser" });
  assert.equal(resolveCheckIn({ role: "staff" }).kind, "adviser");
  assert.equal(resolveCheckIn({ r: "error:not_signed_up", role: "student" }).kind, "error");
  // A real session still wins, so an adviser who really checked in sees it.
  assert.equal(resolveCheckIn({ visit: open, role: "staff" }).kind, "in");
});

test("only a wrong-account scan offers to switch account", () => {
  assert.deepEqual(resolveCheckIn({ r: "error:not_allowed", role: "student" }), { kind: "error", message: scanError("not_allowed"), action: "retry", live: undefined, switchAccount: true });
  assert.equal("switchAccount" in resolveCheckIn({ r: "error:wrong_room", role: "student" }), false);
});
