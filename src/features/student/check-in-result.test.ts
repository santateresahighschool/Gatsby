import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { errorCode, fmtDuration, resolveCheckIn } from "./check-in-result.ts";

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
  assert.deepEqual(r, { kind: "error", message: "This code expired. Scan the screen again.", live: undefined });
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
