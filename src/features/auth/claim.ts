import "server-only";
import { createClient } from "@/lib/supabase/server";
import { homeFor, type Person } from "./session";
import { untypedRpc } from "./untyped-rpc";

// Links the signed-in account to its membership in the picked or only school and says where they belong.
// A login that could open several schools goes to /schools to pick one (ADR 0038).
export async function claimAndRoute(schoolId?: string): Promise<string> {
  const supabase = await createClient();
  const { data: person, error } = await untypedRpc<Person>(supabase as never, "claim_person", schoolId ? { p_school_id: schoolId } : {});
  const code = (error as { message?: string } | null)?.message;
  if (code === "pick_school") return "/schools";
  if (error || !person) return `/not-on-roster?why=${encodeURIComponent(code ?? "error")}`;
  if (person.status !== "active") return `/not-on-roster?why=${person.status}`;
  return homeFor(person);
}
