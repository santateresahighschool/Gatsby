import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { layout } from "./asked-rows.ts";

const none = new Set<string>();
const rows = [
  { id: "a", answer: "pending" },
  { id: "b", answer: "maybe" },
  { id: "c", answer: "pending" },
  { id: "d", answer: "no" },
];

test("two cards show and the rest wait behind +N more", () => {
  const { shown, more } = layout(rows, { touched: none, reopened: none, expanded: false });
  assert.deepEqual(shown.map((s: { id: string }) => s.id), ["a", "b"]);
  assert.equal(more, 2);
});

test("a declined ask becomes a one-line row only where the student just said no", () => {
  const { shown, more } = layout([{ id: "d", answer: "no" }, ...rows.slice(0, 1)], { touched: new Set(["d"]), reopened: none, expanded: false });
  assert.deepEqual(shown, [{ id: "d", kind: "line" }, { id: "a", kind: "card" }]);
  assert.equal(more, 0);
});

test("Change turns a said-no line back into a card, and expanding shows everything", () => {
  assert.deepEqual(layout([{ id: "d", answer: "no" }], { touched: new Set(["d"]), reopened: new Set(["d"]), expanded: false }).shown, [{ id: "d", kind: "card" }]);
  const all = layout(rows, { touched: none, reopened: none, expanded: true });
  assert.deepEqual(all.shown.map((s: { kind: string }) => s.kind), ["card", "card", "card", "line"]);
  assert.equal(all.more, 0);
});

test("a declined ask from an earlier visit stays out of sight", () => {
  const { shown, more } = layout([{ id: "d", answer: "no" }], { touched: none, reopened: none, expanded: false });
  assert.deepEqual(shown, []);
  assert.equal(more, 1);
});
