import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { sections, viewFor } from "./shortcut-rows.ts";

test("deck section is named so deck A (absent) is not read as Lists A (present)", () => {
  const titles = sections("⌘").map((s: { title: string }) => s.title);
  assert.ok(titles.includes("Review deck"));
  assert.ok(!titles.includes("Review"));
});

test("the sheet lists only the keys the current view answers to", () => {
  const titles = (path: string, mode = "list") => sections("⌘", viewFor(path, mode)).map((s: { title: string }) => s.title);
  assert.deepEqual(titles("/teacher/review"), ["Anywhere", "Review list"]);
  assert.deepEqual(titles("/teacher/review", "deck"), ["Anywhere", "Review deck"]);
  assert.deepEqual(titles("/teacher/review", "grid"), ["Anywhere", "Review grid"]);
  assert.deepEqual(titles("/teacher/signups"), ["Anywhere", "Lists"]);
  assert.deepEqual(titles("/teacher/calendar"), ["Anywhere", "Calendar"]);
  assert.deepEqual(titles("/teacher/settings"), ["Anywhere"]);
  const today = sections("⌘", viewFor("/teacher", "list"))[1].rows.map((r) => r[0]);
  assert.deepEqual(today, ["Move", "Open"]);
  const deck = sections("⌘", "review-deck")[1].rows.map((r) => r[0]);
  assert.ok(!deck.includes("Undo"), "the deck has no Z undo; S steps back");
});
