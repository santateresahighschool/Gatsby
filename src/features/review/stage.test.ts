import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { fallback, groupTweaks, pairId, tally } from "./stage.ts";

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
