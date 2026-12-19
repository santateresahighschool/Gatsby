import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { REGISTRY } from "../settings/registry.ts";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { pageWords, settingHits } from "./palette-items.ts";

test("the palette lists a known setting by its words and jumps to its row", () => {
  const hits = settingHits(REGISTRY, () => true);
  const cutoff = hits.find((h: { id: string }) => h.id === "school.promotion_cutoff_minutes");
  assert.ok(cutoff);
  assert.match(cutoff.value, /waitlist cutoff/i);
  assert.equal(cutoff.href, "/teacher/settings#school.promotion_cutoff_minutes");
  assert.ok(hits.some((h: { value: string }) => /hours goal/i.test(h.value) && /quota/.test(h.value)));
});

test("a setting whose feature is off is not listed, and pages are not settings", () => {
  const e = { id: "x.y", kind: "setting", label: "Why", section: "Hours", keywords: [], feature: "kiosk" };
  assert.equal(settingHits([e], () => false).length, 0);
  assert.equal(settingHits([e], () => true).length, 1);
  assert.ok(settingHits(REGISTRY, () => true).every((h: { href: string }) => h.href.startsWith("/teacher/settings#")));
});

test("People is found by students and roster", () => {
  const words = pageWords(REGISTRY, "/teacher/students");
  assert.match(words, /students/);
  assert.match(words, /roster/);
  assert.equal(pageWords(REGISTRY, "/schools"), "");
});
