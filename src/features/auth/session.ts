import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";

export type Person = Database["public"]["Tables"]["people"]["Row"];
export type School = Database["public"]["Tables"]["schools"]["Row"];

// The signed-in person's roster row with their school's row, in one round trip, or null when nobody is
// signed in or the account is not linked yet. Every data read starts here, so the join saves a serial hop on every page.
export const getMe = cache(async (): Promise<{ person: Person; school: School | null } | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return null;
  const { data: row } = await supabase.from("people").select("*, school:schools(*)").eq("auth_user_id", data.claims.sub).maybeSingle();
  if (!row) return null;
  const { school, ...person } = row as Person & { school: School | null };
  return { person, school };
});

export const getPerson = cache(async (): Promise<Person | null> => (await getMe())?.person ?? null);

export const homeFor = (p: Pick<Person, "is_admin">) => (p.is_admin ? "/teacher" : "/shifts");

export async function requirePerson(): Promise<Person> {
  const person = await getPerson();
  if (!person) redirect("/");
  if (person.status !== "active") redirect(`/not-on-roster?why=${person.status}`);
  return person;
}

export async function requireTeacher(): Promise<Person> {
  const person = await requirePerson();
  if (!person.is_admin) redirect("/shifts");
  return person;
}
