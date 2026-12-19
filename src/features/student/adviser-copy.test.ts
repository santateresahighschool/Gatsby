import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// The adult a student asks is always "your adviser", never a teacher, an admin or "the door".
const FILES = [
  "student/errors.ts",
  "student/check-in-result.ts",
  "student/hours-view.tsx",
  "student/leaderboard-view.tsx",
  "kiosk/kiosk-view.tsx",
  "kiosk/kiosk-name.tsx",
  "auth/email-form.tsx",
];

test("student-facing strings name the adviser, not a teacher or admin", () => {
  for (const f of FILES) {
    const text = readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
    const bad = (text.match(/"[^"\n]*"/g) ?? []).filter((s) => /\b(a|your|the) (teacher|admin)\b|ask at the door/i.test(s));
    assert.deepEqual(bad, [], f);
  }
});
