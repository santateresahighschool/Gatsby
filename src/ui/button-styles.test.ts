import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { buttonVariants } from "./button-styles.ts";

test("a link drawn as a button carries the button look and lets a later class win", () => {
  const c: string = buttonVariants({ variant: "ink", size: "lg", className: "mt-8 h-9" });
  assert.match(c, /bg-ink/);
  assert.match(c, /mt-8/);
  assert.match(c, /\bh-9\b/);
  assert.doesNotMatch(c, /h-\[52px\]/);
});

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return sources(p);
    return /\.tsx$/.test(f) ? [p] : [];
  });
}

// A <Button tabIndex={-1}> inside a display:contents link leaves the link itself as the only Tab stop on paper but not in a browser, so Tab skipped it.
test("no link wraps a Button taken out of the Tab order", () => {
  const bad = sources(join(import.meta.dirname, "..")).filter((p) => /<Button[^>]*tabIndex=\{-1\}/.test(readFileSync(p, "utf8")));
  assert.deepEqual(bad, []);
});
