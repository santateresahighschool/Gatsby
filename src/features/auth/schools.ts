import "server-only";
import { createClient } from "@/lib/supabase/server";
import { untypedRpc } from "./untyped-rpc";

export type SchoolChoice = { id: string; slug: string; name: string; active: boolean };

// The schools this login may open (ADR 0039): its memberships, or before it has one, the schools its email domain may join.
export async function listSchoolChoices(): Promise<SchoolChoice[]> {
  const supabase = await createClient();
  const { data, error } = await untypedRpc<SchoolChoice[]>(supabase as never, "school_choices");
  if (error) throw new Error("school_choices failed");
  return data ?? [];
}

// Every school email domain, student ones first, for the sign-in form's typo fixer, plus each student domain's address shape.
export async function listSignInDomains(): Promise<{ domains: string[]; shapes: Record<string, string> }> {
  const supabase = await createClient();
  const { data, error } = await untypedRpc<{ domain: string; shape: string | null }[]>(supabase as never, "sign_in_domains");
  // A missing list only turns the typo fixer off; sign-in itself never depends on it.
  const rows = error ? [] : (data ?? []);
  return {
    domains: rows.map((d) => d.domain),
    shapes: Object.fromEntries(rows.flatMap((d) => (d.shape ? [[d.domain, d.shape]] : []))),
  };
}

// True for a personal mailbox (gmail.com and the like), which can sign in from a roster but never start a school.
export async function isWebmailEmail(email: string): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await untypedRpc<boolean>(supabase as never, "is_webmail_domain", { p_domain: email.split("@").pop() ?? "" });
  return data !== false;
}
