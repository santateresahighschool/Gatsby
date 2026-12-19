import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { modFor } from "./device.ts";

test("shortcut hints say Command on Apple devices and Ctrl everywhere else", () => {
  assert.equal(modFor("MacIntel"), "⌘");
  assert.equal(modFor("iPhone"), "⌘");
  assert.equal(modFor("Win32"), "Ctrl+");
  assert.equal(modFor("Linux x86_64"), "Ctrl+");
});
