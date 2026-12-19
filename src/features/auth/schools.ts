import "server-only";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { schoolDomains } from "./email";
import { requestHost } from "./host";
import { untypedRpc } from "./untyped-rpc";

export type SchoolChoice = { id: string; slug: string; name: string; active: boolean };

// The schools this login may open (ADR 0039): its memberships, or before it has one, the schools its email domain may join.
export async function listSchoolChoices(): Promise<SchoolChoice[]> {
  const supabase = await createClient();
  const { data, error } = await untypedRpc<SchoolChoice[]>(supabase as never, "school_choices");
  if (error) throw new Error("school_choices failed");
  return data ?? [];
}

// The email domains of the school whose own address this is, student ones first, plus the student address shape, for the sign-in form's typo fixer.
// On the apex there is no school, so the list is empty and the form never shows one school's domains to another's students.
export async function listSignInDomains(): Promise<{ domains: string[]; shapes: Record<string, string> }> {
  const { slug } = await requestHost();
  if (!slug) return schoolDomains(null);
  // A missing list only turns the typo fixer off; sign-in itself never depends on it.
  try {
    const { data } = await createAdminClient().from("schools").select("student_domains, staff_domains, student_email_shape").eq("slug", slug).maybeSingle();
    return schoolDomains(data);
  } catch {
    return schoolDomains(null); // no service key on a preview: the fixer turns off, sign-in does not
  }
}

// True for a personal mailbox (gmail.com and the like), which can sign in from a roster but never start a school.
export async function isWebmailEmail(email: string): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await untypedRpc<boolean>(supabase as never, "is_webmail_domain", { p_domain: email.split("@").pop() ?? "" });
  return data !== false;
}
