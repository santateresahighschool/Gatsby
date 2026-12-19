// Page-load numbers from a running production server on the LOCAL Supabase stack (never prod).
// Usage: NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/perf.mjs [runs]   (env BASE, ADMIN, STUDENT)
// Signs in with a throwaway password set through the auth admin API (no mail needed), then loads each page `runs` times per profile and prints medians:
// TTFB, LCP, total transfer (compressed bytes over the wire), and JS transfer. Phone profile is 390 wide with 4x CPU throttle.
import { createClient } from "@supabase/supabase-js";
import { chromium } from "playwright";

for (const f of [".env", ".env.local"]) {
  try { process.loadEnvFile(f); } catch {}
}
const base = (process.env.BASE ?? "http://localhost:3111").replace(/\/$/, "");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (!/localhost|127\.0\.0\.1/.test(base) || !/localhost|127\.0\.0\.1/.test(url ?? "")) throw new Error("perf runs against a local stack only");
const runs = Number(process.argv[2] ?? 5);
const ADMIN = process.env.ADMIN ?? "daniel.hale@sths.example";
const STUDENT = process.env.STUDENT ?? "amir.rossi@students.sths.example";

const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const anon = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });

async function cookiesFor(email) {
  // The local auth container stalls now and then under load, so retry a few times.
  for (let i = 0; ; i++) {
    try { return await signedInCookies(email); } catch (e) { if (i >= 5) throw e; }
  }
}

async function signedInCookies(email) {
  // A throwaway password on the local stack avoids waiting on mail; the account must already exist (sign in once through the UI or seed it).
  const { data: list } = await admin.auth.admin.listUsers({ perPage: 200 });
  const user = list.users.find((u) => u.email === email);
  if (!user) throw new Error(`no auth user for ${email}; sign in once through the UI first`);
  const password = "perf-local-only";
  await admin.auth.admin.updateUserById(user.id, { password });
  const { data: s, error: e2 } = await anon.auth.signInWithPassword({ email, password });
  if (e2) throw e2;
  const value = "base64-" + Buffer.from(JSON.stringify(s.session)).toString("base64url");
  const name = `sb-${new URL(url).hostname.split(".")[0]}-auth-token`;
  const parts = value.match(/.{1,3180}/g);
  const host = new URL(base).hostname;
  return (parts.length === 1 ? [[name, value]] : parts.map((p, i) => [`${name}.${i}`, p])).map(([n, v]) => ({ name: n, value: v, domain: host, path: "/" }));
}

const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const profiles = {
  "390 / 4x CPU": { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, cpu: 4 },
  "1440": { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, cpu: 1 },
};
const pages = [
  ["/", null],
  ["/sign-in", null],
  ["/teacher (Today)", ADMIN, "/teacher"],
  ["/shifts (student)", STUDENT, "/shifts"],
];

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const jars = { [ADMIN]: await cookiesFor(ADMIN), [STUDENT]: await cookiesFor(STUDENT) };
const out = [];
for (const [pname, prof] of Object.entries(profiles)) {
  for (const [label, who, path = label] of pages) {
    const ttfb = [], lcp = [], bytes = [], js = [], fcp = [];
    for (let i = -1; i < runs; i++) {
      const { cpu, ...opts } = prof;
      const ctx = await browser.newContext(opts);
      if (who) await ctx.addCookies(jars[who]);
      const page = await ctx.newPage();
      const cdp = await ctx.newCDPSession(page);
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
      await page.addInitScript(() => {
        window.__lcp = 0;
        new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
      });
      await page.goto(base + path, { waitUntil: "load", timeout: 120_000 });
      await page.waitForTimeout(2500);
      const m = await page.evaluate(() => {
        const nav = performance.getEntriesByType("navigation")[0];
        const res = performance.getEntriesByType("resource");
        const fcp = performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0;
        return {
          ttfb: nav.responseStart, lcp: window.__lcp, fcp,
          bytes: nav.transferSize + res.reduce((n, r) => n + r.transferSize, 0),
          js: res.filter((r) => r.initiatorType === "script" || /\.js(\?|$)/.test(r.name)).reduce((n, r) => n + r.transferSize, 0),
          url: location.pathname,
        };
      });
      await ctx.close();
      if (i < 0) continue; // first load warms the server
      ttfb.push(m.ttfb); lcp.push(m.lcp); fcp.push(m.fcp); bytes.push(m.bytes); js.push(m.js);
      if (i === 0 && m.url !== path.split("?")[0]) console.error(`  note: ${path} landed on ${m.url}`);
    }
    out.push({ profile: pname, page: label, ttfb: median(ttfb), fcp: median(fcp), lcp: median(lcp), lcpBest: Math.min(...lcp), kb: median(bytes) / 1024, jsKb: median(js) / 1024 });
  }
}
await browser.close();
console.log("| profile | page | TTFB ms | FCP ms | LCP ms (best) | transfer KB | JS KB |\n|---|---|---|---|---|---|---|");
for (const r of out) console.log(`| ${r.profile} | ${r.page} | ${r.ttfb.toFixed(0)} | ${r.fcp.toFixed(0)} | ${r.lcp.toFixed(0)} (${r.lcpBest.toFixed(0)}) | ${r.kb.toFixed(0)} | ${r.jsKb.toFixed(0)} |`);
