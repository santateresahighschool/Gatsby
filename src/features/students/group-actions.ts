"use server";

import { revalidatePath } from "next/cache";
import { createGroup, restoreGroupClaims, setGroupMembers } from "@/db/groups";
import { UUID, wordsFor } from "@/features/signups/words";

type R = { ok: true } | { ok: false; error: string };
const fin = (r: { ok: boolean; code?: string }): R => {
  if (r.ok) revalidatePath("/teacher/students");
  return r.ok ? { ok: true } : { ok: false, error: wordsFor(r.code ?? "") };
};

export async function addGroup(name: string): Promise<R> {
  return fin(await createGroup(String(name ?? "")));
}

const clean = (groupId: string, personIds: string[]) => (UUID.test(groupId) ? (personIds ?? []).map(String).filter((x) => UUID.test(x)).slice(0, 500) : []);

// On confirms anyone still waiting and adds the rest; off removes them. It is its own inverse, so Undo is the same call.
export async function setMembers(groupId: string, personIds: string[], on: boolean): Promise<R> {
  const ids = clean(groupId, personIds);
  if (ids.length === 0) return { ok: false, error: wordsFor("group_not_found") };
  return fin(await setGroupMembers(groupId, ids, !!on));
}

// The undo of a confirm or remove on a student's own claim: the claim goes back to waiting for the adviser.
export async function restoreClaims(groupId: string, personIds: string[]): Promise<R> {
  const ids = clean(groupId, personIds);
  if (ids.length === 0) return { ok: false, error: wordsFor("group_not_found") };
  return fin(await restoreGroupClaims(groupId, ids));
}
