// Fails when a file uses more off-token values than it did before (a ratchet), so drift can only go down.
// Off-token: type sizes outside DESIGN.md, spacing off the 4px scale, raw colors, motion outside 120-200ms.
// A line ending in `// token-ok: <why>` is skipped (the kiosk code, for example).
// Usage: node scripts/check-tokens.mjs [--update]
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const baselinePath = join(root, "scripts/tokens-baseline.json");
const TYPE = new Set([11, 12, 13, 15, 16, 17, 20, 22, 28, 40, 56]);
const STEP = new Set(["0", "px", "0.5", "1", "1.5", "2", "3", "4", "5", "6", "8", "12", "16", "20", "24", "32", "auto", "full"]);
const PX = new Set([0, 1, 2, 4, 6, 8, 12, 16, 20, 24, 32, 48]);
const rules = [
  ["type", /\btext-\[(\d+)px\]/g, (m) => !TYPE.has(+m[1])],
  ["space", /(?<![\w-])-?(?:p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr|gap|gap-x|gap-y|space-x|space-y)-([\d.]+|px|auto|full)\b(?!\])/g, (m) => !STEP.has(m[1])],
  ["space", /(?<![\w-])-?(?:p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr|gap|gap-x|gap-y)-\[(\d+)px\]/g, (m) => !PX.has(+m[1])],
  ["color", /#[0-9a-fA-F]{6}\b|\b(?:oklch|rgb|rgba|hsl)\(/g, () => true],
  ["motion", /\bduration-(\d+)\b/g, (m) => +m[1] < 120 || +m[1] > 200],
];

const files = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) files.push(p);
  }
})(join(root, "src"));

const found = {};
for (const file of files) {
  const rel = file.slice(root.length + 1);
  readFileSync(file, "utf8").split("\n").forEach((line, i) => {
    if (/\/\/ token-ok:/.test(line)) return;
    for (const [kind, re, bad] of rules)
      for (const m of line.matchAll(re))
        if (bad(m)) (found[rel] ??= []).push(`${rel}:${i + 1} ${kind} ${m[0]}`);
  });
}

const counts = Object.fromEntries(Object.entries(found).map(([f, l]) => [f, l.length]).sort());
if (process.argv.includes("--update")) {
  writeFileSync(baselinePath, JSON.stringify(counts, null, 2) + "\n");
  console.log(`baseline: ${Object.values(counts).reduce((a, b) => a + b, 0)} off-token values in ${Object.keys(counts).length} files`);
  process.exit(0);
}
const base = existsSync(baselinePath) ? JSON.parse(readFileSync(baselinePath, "utf8")) : {};
const worse = Object.keys(counts).filter((f) => counts[f] > (base[f] ?? 0));
for (const f of worse) console.error(`${f}: ${counts[f]} off-token (baseline ${base[f] ?? 0})\n  ` + found[f].join("\n  "));
const better = Object.keys(base).filter((f) => (counts[f] ?? 0) < base[f]);
if (better.length) console.log(`down in ${better.length} file(s); run with --update to lock it in`);
process.exit(worse.length ? 1 : 0);
