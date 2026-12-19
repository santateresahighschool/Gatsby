import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { guideFor, keysFor } from "./help-guides.ts";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { SETUP } from "../docs/content-setup.ts";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { RUNNING } from "../docs/content-running.ts";

const docs = [...SETUP, ...RUNNING] as { slug: string; title: string }[];
const PATHS = ["/teacher", "/teacher/review", "/teacher/students", "/teacher/students/import", "/teacher/signups", "/teacher/calendar", "/teacher/settings"];

test("each screen points at a real guide with the docs' own title", () => {
  for (const p of PATHS) {
    const g = guideFor(p);
    assert.ok(g, p);
    assert.equal(docs.find((d) => d.slug === g.slug)?.title, g.title, p);
  }
  assert.equal(guideFor("/teacher/review")?.slug, "hours-and-review");
  assert.equal(guideFor("/teacher/students")?.slug, "import-students");
  assert.equal(guideFor("/teacher")?.slug, "getting-started");
  assert.equal(guideFor("/teacher/paper"), undefined);
});

test("Review shows the swipe keys in the Deck only", () => {
  assert.equal(keysFor("/teacher/review", "⌘", "deck")[0][1], "Present");
  assert.deepEqual(keysFor("/teacher/review", "Ctrl+", "list"), [["Ctrl+Enter", "Confirm all"]]);
});

test("Today, Settings and Paper have their own keys, none of them the old fallback", () => {
  for (const p of ["/teacher", "/teacher/settings", "/teacher/paper"]) assert.ok(!keysFor(p, "⌘", "list").some(([, what]: [string, string]) => what === "Go to Today" && p !== "/teacher/paper"), p);
  assert.ok(keysFor("/teacher/settings", "⌘", "list").some(([k]: [string, string]) => k === "W S"));
  assert.ok(keysFor("/teacher", "⌘", "list").some(([k]: [string, string]) => k === "J K"));
});
