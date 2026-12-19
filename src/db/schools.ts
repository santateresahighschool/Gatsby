// Starting a school (ADR 0041) and editing its profile (ADR 0054).
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getMe, type Person } from "@/features/auth/session";
import { untypedRpc } from "@/features/auth/untyped-rpc";
import type { SchoolProfile } from "./types";

export type Created = { ok: true; person: Person } | { ok: false; code: string };

const code = (e: unknown) => (e as { message?: string } | null)?.message ?? "error";

// "free", "taken" or "bad" for a school address (ADR 0055).
export async function slugStatus(slug: string): Promise<string> {
  const { data } = await untypedRpc<string>((await createClient()) as never, "school_slug_status", { p_slug: slug });
  return data ?? "bad";
}

// The caller becomes the new school's first admin and it becomes their active school.
export async function createSchool(name: string, timezone: string, attest: boolean, slug: string): Promise<Created> {
  const supabase = await createClient();
  const { data, error } = await untypedRpc<Person>(supabase as never, "create_school", { p_name: name, p_timezone: timezone, p_attest: attest, p_slug: slug });
  if (error || !data) return { ok: false, code: code(error) };
  return { ok: true, person: data };
}

// The signed-in person's school as Settings shows it, from the request-cached row the layout already read.
export async function getSchoolProfile(): Promise<SchoolProfile | null> {
  const school = (await getMe())?.school;
  if (!school) return null;
  return { name: school.name, timezone: school.timezone, staffDomains: school.staff_domains ?? [], studentDomains: school.student_domains ?? [] };
}

// Renames the school and sets its zone. Undo is the same call with the values the client saved before.
export async function updateSchoolProfile(name: string, timezone: string): Promise<{ ok: true } | { ok: false; code: string }> {
  const supabase = await createClient();
  const { error } = await untypedRpc<unknown>(supabase as never, "update_school_profile", { p_name: name, p_timezone: timezone });
  return error ? { ok: false, code: code(error) } : { ok: true };
}

// A school's name by its address, for anyone: the Home Screen manifest is fetched without a session, and a name is public
// once a school has an address. Only the name column is read, and each answer is kept a minute per server instance.
const names = new Map<string, { name: string | null; at: number }>();
export async function getSchoolName(slug: string): Promise<string | null> {
  const hit = names.get(slug);
  if (hit && Date.now() - hit.at < 60_000) return hit.name;
  const { data, error } = await createAdminClient().from("schools").select("name").eq("slug", slug).maybeSingle();
  // A failed lookup names the app by its address instead, and is not kept.
  if (error) return null;
  if (names.size > 500) names.clear();
  names.set(slug, { name: data?.name ?? null, at: Date.now() });
  return data?.name ?? null;
}
