import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { publicMetadata } from "./meta.ts";

test("a public page carries a canonical address and a share card", () => {
  const m = publicMetadata("/pricing", "Pricing", "Free for students.");
  assert.equal(m.alternates?.canonical, "/pricing");
  assert.equal((m.openGraph as { url: string }).url, "/pricing");
  assert.equal((m.openGraph as { siteName: string }).siteName, "Gatsby");
  assert.equal((m.openGraph as { images: { url: string }[] }).images[0].url, "/opengraph-image");
  assert.equal((m.twitter as { card: string }).card, "summary_large_image");
});

test("every public page uses it and the root layout sets metadataBase", () => {
  const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
  for (const [f, path] of [["page", "/"], ["pricing/page", "/pricing"], ["privacy/page", "/privacy"], ["terms/page", "/terms"], ["student-data/page", "/student-data"], ["guides/page", "/guides"], ["docs/[[...slug]]/page", "/docs"]])
    assert.ok(read(`../../app/${f}.tsx`).includes(`publicMetadata("${path}"`), f);
  assert.match(read("../../app/layout.tsx"), /metadataBase: new URL\(SITE\)/);
});

test("guide and docs articles keep the share image and the large card", () => {
  const m = publicMetadata("/guides/x", "X", "Y", "article");
  assert.equal((m.openGraph as { type: string }).type, "article");
  assert.equal((m.openGraph as { images: { url: string }[] }).images[0].url, "/opengraph-image");
  assert.equal((m.twitter as { card: string }).card, "summary_large_image");
});
