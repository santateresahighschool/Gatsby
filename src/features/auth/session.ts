import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";

export type Person = Database["public"]["Tables"]["people"]["Row"];

// The signed-in person's roster row, or null when nobody is signed in or the account is not linked yet.
export const getPerson = cache(async (): Promise<Person | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return null;
  const { data: person } = await supabase.from("people").select("*").eq("auth_user_id", data.claims.sub).maybeSingle();
  return person;
});

export const homeFor = (p: Pick<Person, "role">) => (p.role === "teacher" ? "/teacher" : "/shifts");

export async function requirePerson(): Promise<Person> {
  const person = await getPerson();
  if (!person) redirect("/");
  if (person.status !== "active") redirect(`/not-on-roster?why=${person.status}`);
  return person;
}

export async function requireTeacher(): Promise<Person> {
  const person = await requirePerson();
  if (person.role !== "teacher") redirect("/shifts");
  return person;
}
