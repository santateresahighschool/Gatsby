// Code-taste rule 16 (docs/agents/code-taste.md): school facts come from the school row, so the Pacific zone literal never appears in src outside tests.
// Usage: node scripts/check-school-facts.mjs (runs with `npm run lint`)
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const hits = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.[cm]?[jt]sx?$/.test(name) && !/\.test\.[jt]sx?$/.test(name))
      readFileSync(p, "utf8").split("\n").forEach((line, i) => {
        if (line.includes("America/Los_Angeles")) hits.push(`${p.slice(root.length + 1)}:${i + 1}`);
      });
  }
})(join(root, "src"));

if (hits.length) {
  console.error(`America/Los_Angeles is a school fact; read schools.timezone instead (rule 16):\n  ${hits.join("\n  ")}`);
  process.exit(1);
}
