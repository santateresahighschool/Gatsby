import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { cleanOpen, creditOf, fallback, groupTweaks, nextOpen, openLine, packMarks, pairId, skipLine, tally, unpackMarks } from "./stage.ts";

test("pairId flips the last hex digit, is its own inverse and never equals the input", () => {
  const id = "0b8f3c1e-4d2a-4a77-9c10-5e6d7f8a9b0c";
  assert.notEqual(pairId(id), id);
  assert.equal(pairId(id).slice(0, -1), id.slice(0, -1));
  assert.equal(pairId(pairId(id)), id);
  assert.equal(pairId("0b8f3c1e-4d2a-4a77-9c10-5e6d7f8a9b0d"), "0b8f3c1e-4d2a-4a77-9c10-5e6d7f8a9b0c");
});

test("fallback leans present, leans absent on a missing check-out, and leaves flagged rows to the teacher", () => {
  assert.equal(fallback({ flag: undefined, attendance: "review" }), "present");
  assert.equal(fallback({ flag: undefined, attendance: "missing_checkout" }), "absent");
  assert.equal(fallback({ flag: "auto_closed", attendance: "review" }), undefined);
});

test("tally counts each side and sums hours only for present rows", () => {
  const rows = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];
  const pick = (r: { id: string }) => ({ a: "present", b: "absent", c: "present" })[r.id] as "present" | "absent" | undefined;
  const t = tally(rows, pick, (r) => ({ a: 1.5, b: 2, c: 0.25, d: 9 })[r.id]!);
  assert.deepEqual(t, { present: 2, absent: 1, hours: 1.75 });
});

test("groupTweaks batches present rows with the same change and reason, and drops absent rows", () => {
  const rows = [{ id: "a", studentId: "sa" }, { id: "b", studentId: "sb" }, { id: "c", studentId: "sc" }, { id: "d", studentId: "sd" }];
  const tweaks = { a: { delta: -1, reason: "Left early" }, b: { delta: -1, reason: "Left early" }, c: { delta: 0.5, reason: "" }, d: { delta: -1, reason: "Left early" } };
  assert.deepEqual(groupTweaks(rows, tweaks, ["a", "b", "c"]), [
    { delta: -1, reason: "Left early", who: ["sa", "sb"] },
    { delta: 0.5, reason: "", who: ["sc"] },
  ]);
  assert.deepEqual(groupTweaks(rows, {}, ["a"]), []);
  const twice = [{ id: "a", studentId: "sa" }, { id: "b", studentId: "sa" }];
  assert.deepEqual(groupTweaks(twice, { a: { delta: 1, reason: "" }, b: { delta: 1, reason: "" } }, ["a", "b"]), [
    { delta: 1, reason: "", who: ["sa"] },
    { delta: 1, reason: "", who: ["sa"] },
  ]);
});

test("cleanOpen keeps only open rows that lean present, so flagged and missing-checkout rows stay for the teacher", () => {
  const rows = [
    { id: "a", flag: undefined, attendance: "review" as const },
    { id: "b", flag: "poster" as const, attendance: "review" as const },
    { id: "c", flag: undefined, attendance: "missing_checkout" as const },
    { id: "d", flag: undefined, attendance: "review" as const },
    { id: "e", flag: undefined, attendance: "review" as const },
  ];
  const staged: Record<string, "present" | "absent"> = { d: "absent" };
  assert.deepEqual(cleanOpen(rows, (r) => staged[r.id]).map((r) => r.id), ["a", "e"]);
});

test("skipLine names who was refused and why, and counts the rest", () => {
  const rows = ["a", "b", "c", "d", "e"].map((id) => ({ id, student: { name: id.toUpperCase() } }));
  const line = skipLine(rows, [
    { id: "a", reason: "shift_not_started" },
    { id: "b", reason: "weird" },
    { id: "c", reason: "shift_not_started" },
    { id: "d", reason: "shift_not_started" },
    { id: "zz", reason: "shift_not_started" },
  ]);
  assert.equal(line, "Not saved, still in Review: A (the shift has not started), B (the server said no), C (the shift has not started) and 2 more.");
  assert.equal(skipLine(rows, [{ id: "zz", reason: "x" }]), "Not saved, still in Review: A student (the server said no).");
});

test("marks survive a round trip, drop rows that left the queue, and ignore junk", () => {
  const raw = packMarks({ a: "present", b: "absent", gone: "present" }, { a: { delta: -1, reason: "Left early" }, b: { delta: 1, reason: "" }, gone: { delta: 1, reason: "" } });
  assert.deepEqual(unpackMarks(raw, ["a", "b", "c"]), { staged: { a: "present", b: "absent" }, tweaks: { a: { delta: -1, reason: "Left early" }, b: { delta: 1, reason: "" } } });
  assert.equal(unpackMarks(raw, ["c"]), undefined);
  assert.equal(unpackMarks("{not json", ["a"]), undefined);
  assert.equal(unpackMarks(null, ["a"]), undefined);
  assert.equal(unpackMarks(JSON.stringify({ staged: { a: "maybe" } }), ["a"]), undefined);
  assert.deepEqual(unpackMarks(JSON.stringify({ staged: { a: "present" }, tweaks: { a: { delta: "x" } } }), ["a"]), { staged: { a: "present" }, tweaks: {} });
});

test("creditOf follows the server: fixed shifts pay their hours, actual ones pay in to out inside the shift, a missing check-out runs to the end", () => {
  const actual = { start: "15:00", end: "16:30", creditRule: "actual" as const };
  assert.equal(creditOf({ checkedIn: "15:06", checkedOut: "16:26", shift: actual }), 1.33);
  assert.equal(creditOf({ checkedIn: "15:06", shift: actual }), 1.4);
  assert.equal(creditOf({ shift: actual }), 1.5);
  assert.equal(creditOf({ checkedIn: "14:50", checkedOut: "17:00", shift: actual }), 1.5);
  assert.equal(creditOf({ checkedIn: "16:40", shift: actual }), 0);
  assert.equal(creditOf({ checkedIn: "15:06", checkedOut: "16:26", shift: { ...actual, creditRule: "fixed", fixedHours: 2 } }), 2);
  assert.equal(creditOf({ credit: 0.75, checkedIn: "15:06", shift: actual }), 0.75);
});

test("nextOpen moves the List cursor to the next open row, wraps to the top, and stays when nothing is open", () => {
  const ids = ["a", "b", "c", "d"];
  const open = (set: string[]) => (id: string) => set.includes(id);
  assert.equal(nextOpen(ids, open(["c", "d"]), "a"), "c");
  assert.equal(nextOpen(ids, open(["a"]), "c"), "a");
  assert.equal(nextOpen(ids, open(["b", "d"]), "b"), "d");
  assert.equal(nextOpen(ids, open([]), "b"), "b");
  assert.equal(openLine(1), "1 row still needs present or absent.");
  assert.equal(openLine(3), "3 rows still need present or absent.");
});
