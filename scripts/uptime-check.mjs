// Is the live site up? Hits four public URLs and exits 1 when any fails (ADR 0062).
// Usage: node scripts/uptime-check.mjs        env UPTIME_BASE (default https://ourgatsby.com)
// With OPS_ALERT_EMAIL and RESEND_API_KEY set it also mails the operator when the site goes down, hourly while it stays down, and once when it recovers.
import { readFileSync, writeFileSync } from "node:fs";
import { mailOperator } from "../src/lib/ops-alert.ts";

const base = (process.env.UPTIME_BASE ?? "https://ourgatsby.com").replace(/\/$/, "");
const paths = ["/", "/sign-in", "/api/health", "/c/000000"];
const stateFile = "/tmp/gatsby-uptime.json";

// A page is up when it answers under 400 in time; /c/000000 redirects (to the check-in error screen), so redirects are not followed.
async function probe(path) {
  const t = Date.now();
  try {
    const res = await fetch(base + path, { redirect: "manual", signal: AbortSignal.timeout(10_000), headers: { "user-agent": "gatsby-uptime" } });
    return { path, ok: res.status < 400, note: `${res.status} in ${Date.now() - t}ms` };
  } catch (e) {
    return { path, ok: false, note: String(e?.cause?.code ?? e?.name ?? e) };
  }
}

const results = await Promise.all(paths.map(probe));
const failed = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? "up  " : "DOWN"} ${r.path} ${r.note}`);

let state = { down: false, mailedAt: 0 };
try { state = JSON.parse(readFileSync(stateFile, "utf8")); } catch { /* first run */ }
const now = Date.now();
const lines = results.map((r) => `${r.ok ? "up  " : "DOWN"} ${base}${r.path} ${r.note}`).join("\n");

if (failed.length && (!state.down || now - state.mailedAt > 3_600_000)) {
  await mailOperator(`Gatsby is down: ${failed.map((f) => f.path).join(", ")}`, lines);
  state = { down: true, mailedAt: now };
} else if (!failed.length && state.down) {
  await mailOperator("Gatsby is back up", lines);
  state = { down: false, mailedAt: 0 };
}
writeFileSync(stateFile, JSON.stringify(state));
process.exit(failed.length ? 1 : 0);
