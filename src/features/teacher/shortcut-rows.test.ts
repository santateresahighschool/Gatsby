import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { sections } from "./shortcut-rows.ts";

test("deck section is named so deck A (absent) is not read as Lists A (present)", () => {
  const titles = sections("⌘").map((s: { title: string }) => s.title);
  assert.ok(titles.includes("Review deck"));
  assert.ok(!titles.includes("Review"));
});
