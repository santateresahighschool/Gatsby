"use server";

import { redirect } from "next/navigation";
import { approveMember, declineMember, joinWithLink as join, requeueMember, rotateJoinLink, setMyGrade, setMyProfile } from "@/db/join";
import type { JoinKind } from "@/db/types";
import { homeFor } from "@/features/auth/session";
import type { Result } from "@/lib/write";
import { words } from "./errors";

const res = (r: { ok: boolean; code?: string }): Result => (r.ok ? { ok: true } : { ok: false, error: words(r.code ?? "") });

// The code rides along so the form can name the signed-in email on a wrong-domain refusal without matching words.
export async function joinWithLink(token: string, grade: number | null, name: string | null = null, period: number | null = null, groupIds: string[] = []): Promise<Result & { code?: string }> {
  const r = await join(String(token ?? ""), grade, name === null ? null : String(name), { period, groupIds: groupIds.map(String).slice(0, 20) });
  if (!r.ok) return { ...res(r), code: r.code };
  redirect(r.status === "active" ? homeFor(r.home) : "/not-on-roster?why=pending");
}

export async function rotateLink(kind: JoinKind): Promise<Result & { token?: string }> {
  const r = await rotateJoinLink(kind);
  return r.ok ? { ok: true, token: r.token } : res(r);
}

export const approve = async (id: string): Promise<Result> => res(await approveMember(id));
export const decline = async (id: string): Promise<Result> => res(await declineMember(id));
export const requeue = async (id: string): Promise<Result> => res(await requeueMember(id));

// A student who joined before names were asked for gives theirs on the next open; it only ever replaces an email.
export async function saveMyName(name: string): Promise<Result> {
  return res(await setMyProfile({ name: String(name ?? "") }));
}

// "Finish joining": a student who signed in straight from their school address gives the grade and class period the join
// link would have asked for, and a name if theirs is still their email. Grade first, because a refusal there saves nothing.
export async function saveMyProfile(name: string | null, grade: number | null, period: number | null): Promise<Result> {
  if (grade !== null) {
    const g = await setMyGrade(Number(grade));
    if (!g.ok) return res(g);
  }
  return res(await setMyProfile({ name: name === null ? null : String(name), period: period === null ? null : Number(period) }));
}
