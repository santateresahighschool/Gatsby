// Makes exactly the people in GATSBY_ADMIN_EMAILS the admins of the school, safe to run again.
// Usage: GATSBY_ADMIN_EMAILS="a@x.org=Full Name,b@y.com=Other Name" node scripts/seed-admins.mjs
// Reads NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and the list from the environment, .env or .env.local.
import { createClient } from "@supabase/supabase-js";

for (const f of [".env", ".env.local"]) {
  try { process.loadEnvFile(f); } catch {}
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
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

const db = createClient(url, key, { auth: { persistSession: false } });
const ok = async (q) => {
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data;
};

const school = await ok(db.from("schools").select("id").eq("slug", "sths").single());
const log = (target_id, action) =>
  ok(db.from("access_log").insert({ school_id: school.id, target_id, action, detail: { source: "seed-admins" } }));

// Promote first so there is never a moment without an admin.
for (const { email, name } of list) {
  const found = await ok(db.from("people").select("id, role, status, is_admin").eq("school_id", school.id).eq("email", email).maybeSingle());
  if (found && found.role !== "staff") throw new Error(`${email} is on the roster as a ${found.role}, not staff`);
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
const keep = list.map((a) => a.email);
const current = await ok(db.from("people").select("id, email").eq("school_id", school.id).eq("is_admin", true));
for (const p of current.filter((p) => !keep.includes(p.email))) {
  await ok(db.from("people").update({ is_admin: false }).eq("id", p.id));
}

const { count } = await db.from("people").select("id", { count: "exact", head: true }).eq("school_id", school.id).eq("is_admin", true);
console.log(`admins: ${count}`);
