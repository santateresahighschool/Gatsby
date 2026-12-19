import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { signInHref } from "./email";
import { homeAddress, requestHost } from "./host";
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

// The name the sign-in provider gave (Google carries one; a code sign-in leaves it empty).
export async function getSignInName(): Promise<string> {
  const meta = ((await (await createClient()).auth.getClaims()).data?.claims?.user_metadata ?? {}) as { full_name?: string; name?: string };
  return meta.full_name ?? meta.name ?? "";
}

export const getPerson = cache(async (): Promise<Person | null> => (await getMe())?.person ?? null);

// Where each person belongs (ADR 0030). Admins get the console, staff get /duties, students get /shifts.
export function homeFor(p: Pick<Person, "is_admin" | "role">) {
  if (p.is_admin) return "/teacher";
  if (p.role === "staff") return "/duties";
  return "/shifts";
}

// Tenancy (ADR 0055): a school's pages open only on that school's own address, so the apex and another school's
// subdomain send a signed-in person to the same page on theirs.
export async function requirePerson(): Promise<Person> {
  const me = await getMe();
  // Signed out on a deep link: sign in, then come back to the page (#49).
  if (!me) redirect(signInHref((await requestHost()).path));
  const there = await homeAddress(me.school?.slug);
  if (there) redirect(there);
  if (me.person.status !== "active") redirect(`/not-on-roster?why=${me.person.status}`);
  return me.person;
}

// Each guard sends a wrong-surface visit to that person's own home, which never routes back to the same guard.
export async function requireTeacher(): Promise<Person> {
  const person = await requirePerson();
  if (!person.is_admin) redirect(homeFor(person));
  return person;
}

export async function requireStaff(): Promise<Person> {
  const person = await requirePerson();
  if (person.role !== "staff") redirect(homeFor(person));
  return person;
}

export async function requireStudent(): Promise<Person> {
  const person = await requirePerson();
  if (person.role !== "student") redirect(homeFor(person));
  return person;
}
