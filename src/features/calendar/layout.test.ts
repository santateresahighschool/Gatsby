import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { layout } from "./layout.ts";

const shift = (id: string, start: string, end: string) => ({ id, start, end }) as never;

test("three shifts at the same time get three lanes of one third each", () => {
  const out = layout([shift("a", "15:00", "16:00"), shift("b", "15:00", "16:30"), shift("c", "15:00", "15:30")]);
  assert.deepEqual(out.map((p: { lane: number; lanes: number }) => [p.lane, p.lanes]), [[0, 3], [1, 3], [2, 3]]);
});

test("a later shift reuses a freed lane and a clear gap starts a new group", () => {
  const out = layout([shift("a", "15:00", "16:00"), shift("b", "15:30", "16:30"), shift("c", "16:00", "17:00"), shift("d", "18:00", "19:00")]);
  assert.deepEqual(out.map((p: { lane: number; lanes: number }) => [p.lane, p.lanes]), [[0, 2], [1, 2], [0, 2], [0, 1]]);
});
