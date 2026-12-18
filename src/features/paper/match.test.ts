import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { clock, draftRows, hoursBetween, nameScore, parseSheet } from "./match.ts";

const roster = [
  { id: "a", name: "Maya Lopez" },
  { id: "b", name: "Ethan Tran" },
  { id: "c", name: "Priya Natarajan" },
  { id: "d", name: "Liam O'Connor" },
  { id: "e", name: "Maya Lopes" },
  { id: "f", name: "Jordan Kim" },
];
const shift = { start: "15:00", end: "18:00" };

test("parse: plain JSON, fenced JSON, a bare array, and garbage", () => {
  assert.deepEqual(parseSheet('{"rows":[{"name":"Maya Lopez","in":"3:02","out":"5:58"}]}'), [{ name: "Maya Lopez", in: "3:02", out: "5:58" }]);
  assert.equal(parseSheet('```json\n{"rows":[{"name":"A B","in":null,"out":"6:00"}]}\n```').length, 1);
  assert.equal(parseSheet('[{"name":"A B"}]').length, 1);
  assert.deepEqual(parseSheet("I could not read this image."), []);
  assert.deepEqual(parseSheet('{"rows":[{"name":"","in":null,"out":null},{"name":42}]}'), []);
});

test("clock: after-school times land in the afternoon, written am or pm wins", () => {
  assert.equal(clock("3:02", "15:00", "18:00"), "15:02");
  assert.equal(clock("3.05p", "15:00", "18:00"), "15:05");
  assert.equal(clock("305", "15:00", "18:00"), "15:05");
  assert.equal(clock("5:58", "15:00", "18:00"), "17:58");
  assert.equal(clock("15:30", "15:00", "18:00"), "15:30");
  assert.equal(clock("7:45", "07:30", "11:00"), "07:45");
  assert.equal(clock("7:45pm", "07:30", "11:00"), "19:45");
  assert.equal(clock("12:10", "11:30", "13:00"), "12:10");
  assert.equal(clock("??", "15:00", "18:00"), null);
  assert.equal(clock("25:00", "15:00", "18:00"), null);
  assert.equal(clock(null, "15:00", "18:00"), null);
});

test("hours: quarter hours from the times, the shift length when a time is missing or wrong", () => {
  assert.equal(hoursBetween("15:02", "17:58", "15:00", "18:00"), 3);
  assert.equal(hoursBetween("15:10", "16:45", "15:00", "18:00"), 1.5);
  assert.equal(hoursBetween(null, "17:00", "15:00", "18:00"), 3);
  assert.equal(hoursBetween("17:00", "15:00", "15:00", "18:00"), 3);
});

test("names: case, accents, commas and initials", () => {
  assert.equal(nameScore("maya lopez", "Maya Lopez"), 1);
  assert.equal(nameScore("Lopez, Maya", "Maya Lopez"), 1);
  assert.ok(nameScore("Priya Natarajn", "Priya Natarajan") > 0.88);
  assert.ok(nameScore("M. Lopez", "Maya Lopez") > 0.88);
  assert.ok(nameScore("José Ruiz", "Jose Ruiz") === 1);
  assert.ok(nameScore("Ethan Tran", "Jordan Kim") < 0.5);
});

test("drafts: sure, guess and blank, and nobody matched twice", () => {
  const d = draftRows(
    [
      { name: "Maya Lopez", in: "3:02", out: "5:58" },
      { name: "Etan Tran", in: "3:05", out: "6:00" },
      { name: "Zzyx Qq", in: "3:00", out: "5:00" },
      { name: "Maya Lopez", in: "3:30", out: "5:00" },
      { name: "Liam OConnor", in: null, out: null },
    ],
    roster,
    shift,
  );
  assert.deepEqual(d.map((x) => x.personId), ["a", "b", null, null, "d"]);
  assert.equal(d[0].confidence, "sure");
  assert.equal(d[2].confidence, "none");
  assert.equal(d[0].hours, 3);
  assert.equal(d[4].hours, 3);
  assert.equal(d[0].in, "15:02");
});

test("drafts: a student signed up for the shift breaks a near tie", () => {
  const [row] = draftRows([{ name: "Maya Lope", in: null, out: null }], roster, shift, new Set(["e"]));
  assert.equal(row.personId, "e");
});
