import "server-only";
import { createClient } from "@/lib/supabase/server";
import { homeAddress } from "./host";
import { safeNext } from "./email";
import { homeFor, type Person } from "./session";
import { untypedRpc } from "./untyped-rpc";

// Links the signed-in account to its membership in the picked or only school and says where they belong.
// A login that could open several schools goes to /schools to pick one (ADR 0039).
async function claim(schoolId?: string): Promise<{ home: string; schoolId?: string }> {
  const supabase = await createClient();
  const { data: person, error } = await untypedRpc<Person>(supabase as never, "claim_person", schoolId ? { p_school_id: schoolId } : {});
  const code = (error as { message?: string } | null)?.message;
  if (code === "pick_school") return { home: "/schools" };
  if (error || !person) return { home: `/not-on-roster?why=${encodeURIComponent(code ?? "error")}` };
  if (person.status !== "active") return { home: `/not-on-roster?why=${person.status}` };
  return { home: homeFor(person), schoolId: person.school_id };
}

// Where a signed-in visit lands after the claim: `next` when the role may open it, else the person's home, on their
// school's own subdomain (ADR 0055). A path when they are already there or the app is not on subdomains.
export async function landing(next?: string | null, schoolId?: string): Promise<string> {
  const claimed = await claim(schoolId);
  const path = safeNext(next, claimed.home);
  if (!claimed.schoolId) return path;
  const supabase = await createClient();
  const { data } = await supabase.from("schools").select("slug").eq("id", claimed.schoolId).maybeSingle();
  return (await homeAddress(data?.slug, path)) ?? path;
}
