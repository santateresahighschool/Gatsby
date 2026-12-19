import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { boardsOf, buildBoard } from "./board.ts";

const p = (id: string, hours: number, grade = 10) => ({ id, name: `${id} Last`, grade, hours });

test("ties share the best place and the next place skips", () => {
  const b = buildBoard([p("a", 5), p("b", 3), p("c", 3), p("d", 1)], "d");
  assert.deepEqual(b.lines.map((l: { rank: string }) => l.rank), ["1", "=2", "=2", "4"]);
  assert.equal(b.lines[3].label, "You");
});

test("hours within a tenth tie", () => {
  const b = buildBoard([p("a", 2.04), p("b", 2.0)], "a");
  assert.deepEqual(b.lines.map((l: { rank: string }) => l.rank), ["=1", "=1"]);
});

test("zeros fold into one line, and my own says so", () => {
  const rows = [p("a", 2), p("z1", 0), p("z2", 0), p("z3", 0)];
  assert.deepEqual(buildBoard(rows, "a").lines.at(-1), { id: "zeros", label: "3 students", rank: "=2", hours: 0, me: false });
  assert.equal(buildBoard(rows, "z2").lines.at(-1)?.label, "You and 2 more");
  assert.equal(buildBoard([p("a", 2), p("z", 0)], "a").lines.at(-1)?.rank, "2");
});

test("the chase line is the place just above me and the hours to reach it", () => {
  const b = buildBoard([p("a", 9), p("b", 5), p("c", 5), p("d", 2)], "d");
  assert.deepEqual(b.chase, { place: 2, gap: 3 });
  assert.equal(buildBoard([p("a", 9), p("b", 5)], "a").chase, null);
  assert.deepEqual(buildBoard([p("a", 4), p("z", 0)], "z").chase, { place: 1, gap: 4 });
  assert.equal(buildBoard([p("z", 0), p("y", 0)], "z").chase, null);
});

test("a long board keeps the top, plus my real rank wherever I am", () => {
  const rows = Array.from({ length: 200 }, (_, i) => p(`s${i}`, 200 - i));
  const top = buildBoard(rows, "s0", 50);
  assert.equal(top.lines.length, 50);
  const far = buildBoard(rows, "s120", 50);
  assert.equal(far.lines.length, 52);
  assert.deepEqual(far.lines.at(-2), { id: "gap", label: "", rank: "", hours: 0, me: false, more: 70 });
  assert.deepEqual(far.lines.at(-1), { id: "s120", label: "You", rank: "121", hours: 80, me: true });
  assert.deepEqual(far.chase, { place: 120, gap: 1 });
});

test("a gap line stands between the cut-off top and my line, and only when students are skipped", () => {
  const rows = Array.from({ length: 200 }, (_, i) => p(`s${i}`, 200 - i));
  assert.equal(buildBoard(rows, "s50", 50).lines.some((l: { more?: number }) => l.more), false);
  assert.equal(buildBoard(rows, "s51", 50).lines.at(-2)?.more, 1);
  assert.equal(buildBoard(rows, "s10", 50).lines.some((l: { more?: number }) => l.more), false);
  const zeros = [...Array.from({ length: 60 }, (_, i) => p(`s${i}`, 60 - i)), p("z1", 0)];
  assert.equal(buildBoard(zeros, "z1", 50).lines.at(-2)?.more, 10);
  assert.equal(buildBoard(zeros.slice(0, 40).concat(p("z1", 0)), "z1", 50).lines.some((l: { more?: number }) => l.more), false);
});

test("a cut-off board drops the zero line unless it is mine", () => {
  const rows = [...Array.from({ length: 60 }, (_, i) => p(`s${i}`, 60 - i)), p("z1", 0), p("z2", 0)];
  assert.equal(buildBoard(rows, "s0", 50).lines.every((l: { id: string }) => l.id !== "zeros"), true);
  assert.equal(buildBoard(rows, "z1", 50).lines.at(-1)?.label, "You and 1 more");
});

test("grade board counts only the grade; no grade means no grade board", () => {
  const rows = [p("a", 9, 11), p("b", 5, 10), p("c", 3, 10)];
  const mine = boardsOf(rows, "c");
  assert.equal(mine.viewerGrade, 10);
  assert.deepEqual(mine.grade!.lines.map((l: { rank: string }) => l.rank), ["1", "2"]);
  assert.deepEqual(mine.school.lines.map((l: { rank: string }) => l.rank), ["1", "2", "3"]);
  assert.equal(boardsOf([{ ...p("c", 3), grade: null }], "c").grade, null);
});
