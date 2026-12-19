// Proves the student join holds under a crowd: N students (default 100) open the link and join in the same instant
// through the real API path (PostgREST to join_with_link), then a double-tap wave repeats it for some of them.
// Needs the 100 fixed logins signed in (the first run takes about 18 minutes, later runs reuse tokens for an hour). Runs only against the gatsby-staging project (GATSBY_STAGING_SUPABASE_URL, _ANON_KEY, _SERVICE_ROLE_KEY) and
// deletes everything it made. Usage: node scripts/load-join.mjs [N]
const U = process.env.GATSBY_STAGING_SUPABASE_URL, ANON = process.env.GATSBY_STAGING_ANON_KEY, SVC = process.env.GATSBY_STAGING_SERVICE_ROLE_KEY;
if (!U || !ANON || !SVC) { console.error("Set GATSBY_STAGING_SUPABASE_URL, _ANON_KEY and _SERVICE_ROLE_KEY (never prod)."); process.exit(2); }
const REF = process.env.SUPABASE_PROJECT_REF;
if (REF && U.includes(REF)) { console.error("That URL is the production project. This rig runs on gatsby-staging only."); process.exit(2); }
const N = Number(process.argv[2] ?? 100);
import { existsSync, readFileSync, writeFileSync } from "node:fs";
// The crowd is the same 100 logins every run: hosted auth allows about 30 password sign-ins per 5 minutes per IP, so
// their tokens are cached in /tmp for their hour of life and a first run signs them in slowly.
const tag = `loadjoin-${Date.now()}`;
const PW = "pw-load-join-fixed";
const CACHE = "/tmp/loadjoin-tokens.json";
const cache = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, "utf8")) : {};
const fresh = (t) => t && JSON.parse(Buffer.from(t.split(".")[1], "base64url").toString()).exp * 1000 > Date.now() + 120_000;
const hdr = (key, tok) => ({ apikey: key, authorization: `Bearer ${tok ?? key}`, "content-type": "application/json" });
const api = async (path, init) => { const r = await fetch(U + path, init); const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; } return { ok: r.ok, status: r.status, body: j }; };
const pool = async (items, size, fn) => { const out = []; let i = 0; await Promise.all(Array.from({ length: size }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } })); return out; };
const rpc = (name, args, tok) => api(`/rest/v1/rpc/${name}`, { method: "POST", headers: hdr(ANON, tok), body: JSON.stringify(args) });
const pct = (a, p) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))];

const made = [];
const mkUser = async (email, keep = false) => {
  const r = await api("/auth/v1/admin/users", { method: "POST", headers: hdr(SVC), body: JSON.stringify({ email, password: PW, email_confirm: true, user_metadata: { full_name: "Load " + email.split("@")[0] } }) });
  if (!r.ok && !/already|exists|registered/i.test(JSON.stringify(r.body))) throw new Error("create user " + JSON.stringify(r.body));
  if (r.ok && !keep) made.push(r.body.id);
};
const sleep = (ms) => new Promise((s) => setTimeout(s, ms));
const signIn = async (email) => {
  if (fresh(cache[email])) return cache[email];
  for (let t = 0; t < 12; t++) {
    const r = await api("/auth/v1/token?grant_type=password", { method: "POST", headers: hdr(ANON), body: JSON.stringify({ email, password: PW }) });
    if (r.ok) { cache[email] = r.body.access_token; writeFileSync(CACHE, JSON.stringify(cache)); return cache[email]; }
    await sleep(r.status === 429 ? 30_000 : 1000);
  }
  throw new Error("sign in " + email);
};

let schoolId = null, fail = 0;
const check = (name, ok, detail = "") => { console.log(`${ok ? "ok  " : "FAIL"} ${name} ${detail}`); if (!ok) fail++; };
try {
  const adviser = `${tag}-adviser@sunrise.invalid`;
  await mkUser(adviser);
  const at = await signIn(adviser);
  const s = await rpc("create_school", { p_name: `Load ${tag}`, p_timezone: "America/Los_Angeles", p_attest: true, p_slug: "lj" + Date.now().toString(36) }, at);
  if (!s.ok) throw new Error("create_school " + JSON.stringify(s.body));
  schoolId = s.body.school_id ?? s.body.id;
  const links = await api(`/rest/v1/join_links?select=kind,token&revoked_at=is.null`, { headers: hdr(ANON, at) });
  const token = links.body.find((l) => l.kind === "student").token;
  const gs = [];
  for (const g of ["ASB exec", "Class officers", "Table group A"]) gs.push((await rpc("group_create", { p_name: g }, at)).body.id);

  console.log(`setting up ${N} students`);
  const emails = Array.from({ length: N }, (_, i) => `loadjoin-fixed-s${i}@students.invalid`);
  await pool(emails, 10, (e) => mkUser(e, true));
  const toks = await pool(emails, 1, async (e) => { const had = fresh(cache[e]); const t = await signIn(e); if (!had) await sleep(10_000); return t; });

  console.log(`joining ${N} at once`);
  const t0 = Date.now();
  const res = await Promise.all(toks.map(async (tok, i) => {
    const t = Date.now();
    const r = await rpc("join_with_link", { p_token: token, p_grade: 9 + (i % 4), p_name: `Load Student ${i}`, p_period: 1 + (i % 7), p_group_ids: [gs[i % 3]] }, tok);
    return { ...r, ms: Date.now() - t };
  }));
  const wall = Date.now() - t0;
  const ms = res.map((r) => r.ms);
  const bad = res.filter((r) => !r.ok);
  console.log(`wall ${wall}ms, p50 ${pct(ms, 0.5)}ms, p95 ${pct(ms, 0.95)}ms, max ${Math.max(...ms)}ms`);
  check(`all ${N} joins succeed`, bad.length === 0, bad.length ? JSON.stringify(bad.slice(0, 3).map((b) => [b.status, b.body])) : "");

  const people = await api(`/rest/v1/people?select=id,grade,period,role,status&school_id=eq.${schoolId}&role=eq.student&limit=1000`, { headers: hdr(ANON, at) });
  check("one active student per login", people.body.length === N && people.body.every((p) => p.status === "active"), `rows ${people.body.length}`);
  check("period and grade stored", people.body.every((p) => p.period >= 1 && p.grade >= 9));
  const gm = await api(`/rest/v1/group_members?select=person_id,confirmed_at&school_id=eq.${schoolId}&limit=1000`, { headers: hdr(ANON, at) });
  check("one unconfirmed claim each", gm.body.length === N && gm.body.every((m) => m.confirmed_at === null), `rows ${gm.body.length}`);

  console.log("double-tap wave");
  const dup = await Promise.all(toks.slice(0, 30).flatMap((tok, i) => [1, 2, 3].map(() => rpc("join_with_link", { p_token: token, p_grade: 9, p_name: `Load Student ${i}`, p_period: 2, p_group_ids: [gs[0]] }, tok))));
  check("repeat joins never error", dup.every((r) => r.ok), JSON.stringify(dup.filter((r) => !r.ok).slice(0, 2).map((b) => b.body)));
  const after = await api(`/rest/v1/people?select=id&school_id=eq.${schoolId}&role=eq.student&limit=1000`, { headers: hdr(ANON, at) });
  check("and make no duplicate people", after.body.length === N, `rows ${after.body.length}`);
} catch (e) { console.error(e); fail++; } finally {
  if (schoolId) await api(`/rest/v1/schools?id=eq.${schoolId}`, { method: "DELETE", headers: hdr(SVC) });
  await pool(made, 10, (id) => api(`/auth/v1/admin/users/${id}`, { method: "DELETE", headers: hdr(SVC) }));
  console.log(`cleaned the school and ${made.length} throwaway users`);
}
console.log(fail ? "FAIL" : "PASS");
process.exit(fail ? 1 : 0);
