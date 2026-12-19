// Prints First Load JS per route (raw and gzip KB) from the last `next build`.
// Usage: node scripts/route-sizes.mjs [--budget=KB]  (exits 1 when any real route's gzip First Load JS passes the budget)
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const budget = Number((process.argv.find((a) => a.startsWith("--budget=")) ?? "").slice(9)) || 0;
const stats = JSON.parse(readFileSync(".next/diagnostics/route-bundle-stats.json", "utf8"));
const gz = new Map();
const size = (p) => {
  if (!gz.has(p)) gz.set(p, gzipSync(readFileSync(p)).length);
  return gz.get(p);
};
const rows = stats
  .filter((r) => !r.route.startsWith("/dev/") && !r.route.startsWith("/api/"))
  .map((r) => ({ route: r.route, raw: r.firstLoadUncompressedJsBytes / 1024, gzip: r.firstLoadChunkPaths.reduce((n, p) => n + size(p), 0) / 1024 }))
  .sort((a, b) => b.gzip - a.gzip);
for (const r of rows) console.log(`${r.route.padEnd(32)} ${r.raw.toFixed(0).padStart(5)} KB raw  ${r.gzip.toFixed(0).padStart(4)} KB gzip`);
const over = budget ? rows.filter((r) => r.gzip > budget) : [];
if (over.length) {
  console.error(`over the ${budget} KB gzip budget: ${over.map((r) => r.route).join(", ")}`);
  process.exit(1);
}
