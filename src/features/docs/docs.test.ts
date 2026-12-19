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

test("the nine first topics exist, with the join link and calendar guides beside them", () => {
  for (const s of ["share-join-link", "calendar", "getting-started", "connect-canvas", "import-students", "shifts-and-signups", "kiosk-check-in", "hours-and-review", "for-students", "settings", "security-and-privacy"]) assert.ok(slugs.has(s), s);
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
  // The phone header keeps Guides in view, and the footer on every public page reaches Guides, Pricing and Student data.
  assert.match(chrome, /href="\/guides" className=\{cn\(navLink, "flex"\)\}/);
  const footer = chrome.slice(chrome.indexOf("export function SiteFooter"));
  for (const href of ["/guides", "/pricing", "/student-data"]) assert.ok(footer.includes(`href="${href}"`), href);
});

test("the Home Screen page has a drawn step for every tap on each device and ends in the email code", async () => {
  // @ts-expect-error Node's test runner needs the extension that tsc does not allow
  const { detect } = await import("./platform.ts");
  const d = DOCS.find((x) => x.slug === "home-screen")!;
  const devices = d.sections.filter((s) => s.platform);
  assert.deepEqual(devices.map((s) => s.platform), ["iphone-safari", "iphone-chrome", "android"]);
  for (const s of devices) {
    assert.equal(s.art?.length, s.steps?.length, s.heading);
    assert.match(s.steps!.at(-1)!, /Email me a code/, s.heading);
    for (const t of [...s.body, ...s.steps!]) assert.ok(!/\]\(/.test(t), `${s.heading} tabs render plain text`);
  }
  assert.equal(detect("Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) Version/26.2 Mobile/15E148 Safari/604.1", 5), "iphone-safari");
  assert.equal(detect("Mozilla/5.0 (iPhone; CPU iPhone OS 26_2 like Mac OS X) CriOS/143.0 Mobile/15E148 Safari/604.1", 5), "iphone-chrome");
  assert.equal(detect("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/26.2 Safari/605.1.15", 5), "iphone-safari");
  assert.equal(detect("Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/143.0 Mobile Safari/537.36", 5), "android");
  assert.equal(detect("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/26.2 Safari/605.1.15", 0), null);
});

test("the install line is for students only and opens the guide", () => {
  assert.match(read("../student/install-hint.tsx"), /href="\/docs\/home-screen"/);
  for (const f of ["hours-view", "leaderboard-view", "shifts-view"]) assert.match(read(`../student/${f}.tsx`), /<Header title="[A-Za-z]+" install[^>]*\/>/, f);
  for (const f of ["../staff/duties-view.tsx", "../staff/open-view.tsx"]) assert.doesNotMatch(read(f), /install/, f);
});

test("error screens retry the load instead of resetting the boundary", () => {
  for (const f of ["../../app/(student)/error.tsx", "../../app/error.tsx"]) {
    assert.match(read(f), /onClick=\{retry\}/, f);
    assert.doesNotMatch(read(f), /reset/, f);
  }
});

test("the student account sheet signs out only from the confirming button, and the Home Screen line floats", () => {
  const h = read("../student/header.tsx");
  assert.equal(h.match(/action=\{signOut\}/g)?.length, 1);
  assert.match(h, /onClick=\{\(\) => setAsk\(true\)\}/);
  assert.match(read("../student/install-hint.tsx"), /fixed inset-x-0 bottom-\[calc\(env\(safe-area-inset-bottom\)\+84px\)\]/);
});
