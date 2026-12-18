import "server-only";
import { createClient } from "@/lib/supabase/server";
import { homeFor } from "./session";

// Links the signed-in Google account to its roster row (or makes a student) and says where they belong.
export async function claimAndRoute(): Promise<string> {
  const supabase = await createClient();
  const { data: person, error } = await supabase.rpc("claim_person");
  if (error || !person) return `/not-on-roster?why=${encodeURIComponent(error?.message ?? "error")}`;
  if (person.status !== "active") return `/not-on-roster?why=${person.status}`;
  return homeFor(person);
}
