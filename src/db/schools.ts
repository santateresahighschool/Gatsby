// Starting a school (ADR 0041). The caller becomes the new school's first admin and it becomes their active school.
import { createClient } from "@/lib/supabase/server";
import { untypedRpc } from "@/features/auth/untyped-rpc";
import type { Person } from "@/features/auth/session";

export type Created = { ok: true; person: Person } | { ok: false; code: string };

export async function createSchool(name: string, timezone: string, attest: boolean): Promise<Created> {
  const supabase = await createClient();
  const { data, error } = await untypedRpc<Person>(supabase as never, "create_school", { p_name: name, p_timezone: timezone, p_attest: attest });
  if (error || !data) return { ok: false, code: (error as { message?: string } | null)?.message ?? "error" };
  return { ok: true, person: data };
}
