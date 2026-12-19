import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { SETUP } from "./content-setup.ts";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { RUNNING } from "./content-running.ts";
import type { Doc } from "./types";

const DOCS: Doc[] = [...SETUP, ...RUNNING];
const GROUPS = ["Get set up", "Run the program", "For students", "Settings and trust"];

const slugs = new Set(DOCS.map((d) => d.slug));
const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const texts = (d: Doc) => [d.description, ...d.sections.flatMap((s) => [...s.body, ...(s.steps ?? [])])];

test("slugs are unique and URL-safe, and every page is in a group", () => {
  assert.equal(slugs.size, DOCS.length);
  assert.match(read("./docs.ts"), /GROUPS = \["Get set up", "Run the program", "For students", "Settings and trust"\]/);
  assert.match(read("./docs.ts"), /DOCS: Doc\[\] = \[\.\.\.SETUP, \.\.\.RUNNING\]/);
  for (const d of DOCS) {
    assert.match(d.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/, d.slug);
    assert.ok(GROUPS.includes(d.group), d.slug);
  }
});

test("every page has a title, a description and sections with words", () => {
  for (const d of DOCS) {
    assert.ok(d.title && d.description.length >= 30, d.slug);
    assert.ok(d.sections.length >= 2, d.slug);
    for (const s of d.sections) assert.ok(s.heading && s.body.length > 0 && s.body.every(Boolean), `${d.slug}: ${s.heading}`);
  }
});

test("the nine first topics exist", () => {
  for (const s of ["getting-started", "connect-canvas", "import-students", "shifts-and-signups", "kiosk-check-in", "hours-and-review", "for-students", "settings", "security-and-privacy"]) assert.ok(slugs.has(s), s);
});

test("inline docs links resolve and no page states a price or names a customer school", () => {
  for (const d of DOCS)
    for (const t of texts(d)) {
      for (const m of t.matchAll(/\]\(\/docs\/([^)#]+)\)/g)) assert.ok(slugs.has(m[1]), `${d.slug} links to unknown ${m[1]}`);
      assert.ok(!/\$\d/.test(t), `${d.slug} states a price`);
      assert.ok(!/evhs|evergreen/i.test(t), d.slug);
    }
});

test("the docs are public, in the sitemap and linked from the header and footer", () => {
  assert.match(read("../../proxy.ts"), /pathname === "\/docs" \|\| pathname\.startsWith\("\/docs\/"\)/);
  assert.match(read("../../app/sitemap.ts"), /DOCS\.map\(\(d\) => \(\{ url: `\$\{SITE\}\/docs\/\$\{d\.slug\}`/);
  const chrome = read("../home/site-chrome.tsx");
  assert.equal(chrome.match(/href="\/docs"/g)?.length, 2);
});
