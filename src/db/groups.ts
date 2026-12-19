import "server-only";
import { untypedRpc } from "@/features/auth/untyped-rpc";
import { createClient } from "@/lib/supabase/server";
import type { GroupMember, GroupWithMembers } from "./types";

// The school's live groups and who is in each, confirmed or still waiting for the adviser. One school's membership rows
// (a few per student), so the cap is high on purpose and a result that reaches it throws instead of dropping people.
const CAP = 5000;

export async function listGroups(): Promise<GroupWithMembers[]> {
  const supabase = await createClient();
  const [g, m] = await Promise.all([
    supabase.from("groups").select("id, name").is("archived_at", null).order("name").limit(200),
    supabase.from("group_members" as never).select("group_id, person_id, confirmed_at").limit(CAP),
  ]);
  if (g.error || m.error) throw new Error("groups failed");
  const members = (m.data ?? []) as unknown as { group_id: string; person_id: string; confirmed_at: string | null }[];
  if (members.length >= CAP) throw new Error("groups failed");
  const by = new Map<string, GroupMember[]>();
  for (const x of members) by.set(x.group_id, [...(by.get(x.group_id) ?? []), { personId: x.person_id, confirmed: x.confirmed_at !== null }]);
  return (g.data ?? []).map((x) => ({ id: x.id, name: x.name, members: by.get(x.id) ?? [] }));
}

type Done = { ok: true } | { ok: false; code: string };
const run = async (fn: string, args: object): Promise<Done> => {
  const supabase = await createClient();
  const r = await untypedRpc<unknown>(supabase as never, fn, args);
  return r.error ? { ok: false, code: (r.error as { message?: string }).message ?? "error" } : { ok: true };
};

export const createGroup = (name: string) => run("group_create", { p_name: name });
export const setGroupMembers = (groupId: string, personIds: string[], on: boolean) => run("group_set_members", { p_group_id: groupId, p_person_ids: personIds, p_on: on });
export const restoreGroupClaims = (groupId: string, personIds: string[]) => run("group_restore_claims", { p_group_id: groupId, p_person_ids: personIds });
