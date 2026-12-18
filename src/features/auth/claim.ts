import "server-only";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { SURFACE_COOKIE, homeFor, type Surface } from "./session";

// Links the signed-in Google account to its roster row (or makes a student) and says where they belong.
export async function claimAndRoute(): Promise<string> {
  const supabase = await createClient();
  const { data: person, error } = await supabase.rpc("claim_person");
  if (error || !person) return `/not-on-roster?why=${encodeURIComponent(error?.message ?? "error")}`;
  if (person.status !== "active") return `/not-on-roster?why=${person.status}`;
  if (person.role !== "staff" || person.is_admin) return homeFor(person);
  const surface = (await cookies()).get(SURFACE_COOKIE)?.value as Surface | undefined;
  const onConsole = surface === "console" && !!(await supabase.rpc("is_console")).data;
  return homeFor(person, { console: onConsole, surface });
}
