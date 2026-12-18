// Makes exactly the people in GATSBY_ADMIN_EMAILS the admins of the school, safe to run again.
// Usage: GATSBY_ADMIN_EMAILS="a@x.org=Full Name,b@y.com=Other Name" node scripts/seed-admins.mjs [--create] [--yes]
// Without --yes it prints the plan and writes nothing. Emails not already in people are refused unless --create is passed.
// Reads NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, GATSBY_SCHOOL_SLUG (the school's slug) and the list from the environment, .env or .env.local.
import { createClient } from "@supabase/supabase-js";

for (const f of [".env", ".env.local"]) {
  try { process.loadEnvFile(f); } catch {}
}

const create = process.argv.includes("--create");
const yes = process.argv.includes("--yes");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const list = (process.env.GATSBY_ADMIN_EMAILS ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean)
  .map((s) => {
    const i = s.indexOf("=");
    const email = (i < 0 ? s : s.slice(0, i)).trim().toLowerCase();
    return { email, name: (i < 0 ? email : s.slice(i + 1)).trim() || email };
  });
if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required");
if (!list.length) throw new Error("GATSBY_ADMIN_EMAILS is empty; refusing to leave the school without an admin");
const bad = list.filter((a) => !EMAIL.test(a.email));
if (bad.length) throw new Error(`not an email: ${bad.map((a) => JSON.stringify(a.email)).join(", ")}; nothing was written`);

const db = createClient(url, key, { auth: { persistSession: false } });
const ok = async (q) => {
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data;
};

const slug = process.env.GATSBY_SCHOOL_SLUG;
if (!slug) throw new Error("GATSBY_SCHOOL_SLUG is not set; name the school's slug so admins land in the right school");
const school = await ok(db.from("schools").select("id").eq("slug", slug).single());
const log = (target_id, action) =>
  ok(db.from("access_log").insert({ school_id: school.id, target_id, action, detail: { source: "seed-admins" } }));

const people = await ok(db.from("people").select("id, email, role, status, is_admin").eq("school_id", school.id));
const byEmail = new Map(people.map((p) => [p.email.toLowerCase(), p]));
const keep = new Set(list.map((a) => a.email));
const missing = list.filter((a) => !byEmail.has(a.email));
const wrongRole = list.filter((a) => byEmail.get(a.email) && byEmail.get(a.email).role !== "staff");
const promote = list.filter((a) => !byEmail.get(a.email)?.is_admin);
const demote = people.filter((p) => p.is_admin && !keep.has(p.email.toLowerCase()));

console.log(`promote: ${promote.map((a) => a.email).join(", ") || "none"}`);
console.log(`demote:  ${demote.map((p) => p.email).join(", ") || "none"}`);
if (missing.length) console.log(`not in people: ${missing.map((a) => a.email).join(", ")}${create ? " (will be created as staff)" : ""}`);
if (wrongRole.length) throw new Error(`${wrongRole.map((a) => a.email).join(", ")} on the roster but not as staff; nothing was written`);
if (missing.length && !create) throw new Error("pass --create to add the emails above; nothing was written");
if (!yes) {
  console.log("dry run; pass --yes to write");
  process.exit(0);
}

// Promote first so there is never a moment without an admin.
for (const { email, name } of list) {
  const found = byEmail.get(email);
  const row = found
    ? found
    : await ok(db.from("people").insert({ school_id: school.id, email, full_name: name, role: "staff", status: "active" }).select("id, role, status, is_admin").single());
  if (row.status !== "active") await ok(db.from("people").update({ status: "active" }).eq("id", row.id));
  if (!row.is_admin) {
    await ok(db.from("people").update({ is_admin: true }).eq("id", row.id));
    await log(row.id, "admin_on");
  }
}

// Demote everyone else; the database writes the admin_off line itself.
for (const p of demote) await ok(db.from("people").update({ is_admin: false }).eq("id", p.id));

const { count } = await db.from("people").select("id", { count: "exact", head: true }).eq("school_id", school.id).eq("is_admin", true);
console.log(`admins: ${count}`);
