import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { SIGNUPS } from "./articles/signups.ts";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { HOURS } from "./articles/hours.ts";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { CHECKIN } from "./articles/checkin.ts";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { DOC_FOR, DEFAULT_DOC } from "./docs-links.ts";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { SETUP } from "../docs/content-setup.ts";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { RUNNING } from "../docs/content-running.ts";
import type { Guide } from "./types";

const ALL: Guide[] = [...SIGNUPS, ...HOURS, ...CHECKIN];
const slugs = new Set(ALL.map((g) => g.slug));
const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const linksIn = (g: Guide) => [g.answer, ...g.sections.flatMap((s) => s.body), ...g.fits, ...g.faq.map((f) => f.a)].flatMap((t) => [...t.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1]));

test("slugs are unique, URL-safe and permanent", () => {
  assert.equal(slugs.size, ALL.length);
  for (const g of ALL) assert.match(g.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/, g.slug);
});

test("every article has what its page and its JSON-LD render", () => {
  for (const g of ALL) {
    assert.ok(g.title.length > 10, g.slug);
    assert.ok(g.description.length >= 40 && g.description.length <= 200, `${g.slug} description length`);
    assert.ok(g.answer.length > 80, `${g.slug} answer`);
    assert.ok(g.sections.length >= 3, `${g.slug} needs steps`);
    for (const s of g.sections) {
      assert.ok(s.heading && s.body.length > 0, `${g.slug} section ${s.heading}`);
      assert.ok(!/^step\s*\d/i.test(s.heading), `${g.slug}: the page numbers steps, so "${s.heading}" must not`);
    }
    assert.ok(g.fits.length > 0 && g.fits.every(Boolean), `${g.slug} needs a Where Gatsby fits section`);
    assert.ok(g.faq.length > 0, `${g.slug} needs an FAQ`);
    for (const f of g.faq) assert.ok(f.q && f.a, `${g.slug} faq`);
  }
});

test("related links and inline links point at real articles", () => {
  for (const g of ALL) {
    for (const r of g.related) assert.ok(slugs.has(r), `${g.slug} relates to unknown ${r}`);
    assert.ok(!g.related.includes(g.slug), `${g.slug} relates to itself`);
    for (const href of linksIn(g)) if (href.startsWith("/guides/")) assert.ok(slugs.has(href.slice("/guides/".length)), `${g.slug} links to unknown ${href}`);
  }
});

test("articles state no price for Gatsby", () => {
  for (const g of ALL) {
    const own = [g.answer, ...g.sections.flatMap((s) => s.body), ...g.fits, ...g.faq.map((f) => f.a)].join(" ");
    for (const sentence of own.split(/(?<=\.)\s/)) {
      if (/\$\d/.test(sentence)) assert.ok(!/gatsby/i.test(sentence) || /(SignUp|MobileServe|Track It)/i.test(sentence), `${g.slug}: ${sentence}`);
    }
  }
});

test("the index lists every article and the sitemap lists the index and every article", () => {
  const index = read("./guides.ts");
  for (const group of ["SIGNUPS", "HOURS", "CHECKIN"]) assert.match(index, new RegExp(`${group}`));
  assert.match(index, /GUIDES: Guide\[\] = \[\.\.\.SIGNUPS, \.\.\.HOURS, \.\.\.CHECKIN\]/);
  assert.match(index, /GROUPS[\s\S]*SIGNUPS[\s\S]*HOURS[\s\S]*CHECKIN/);
  const sitemap = read("../../app/sitemap.ts");
  assert.match(sitemap, /"\/guides"/);
  assert.match(sitemap, /GUIDES\.map\(\(g\) => \(\{ url: `\$\{SITE\}\/guides\/\$\{g\.slug\}`/);
});

test("the articles route is public and labeled Guides", () => {
  assert.match(read("../../proxy.ts"), /pathname === "\/guides" \|\| pathname\.startsWith\("\/guides\/"\)/);
  assert.match(read("../../app/guides/page.tsx"), /publicMetadata\("\/guides", "Guides"/);
});

test("every guide points at a docs how-to that exists", () => {
  const docSlugs = new Set([...SETUP, ...RUNNING].map((d: { slug: string }) => d.slug));
  assert.ok(docSlugs.has(DEFAULT_DOC));
  for (const [guide, doc] of Object.entries(DOC_FOR)) {
    assert.ok(slugs.has(guide), `docs-links names unknown guide ${guide}`);
    assert.ok(docSlugs.has(doc as string), `${guide} points at unknown doc ${doc}`);
  }
  for (const g of ALL) assert.ok(DOC_FOR[g.slug], `${g.slug} has no docs link`);
});
