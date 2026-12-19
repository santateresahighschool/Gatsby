import "server-only";
import { getMe } from "@/features/auth/session";
import { untypedRpc } from "@/features/auth/untyped-rpc";
import { isDeadLink } from "@/features/join/errors";
import { createClient } from "@/lib/supabase/server";
import type { JoinInfo, JoinKind, JoinLink, JoinProfile, PendingMember } from "./types";

type Rpc<T> = { data: T | null; error: unknown };
const code = (e: unknown) => (e as { message?: string } | null)?.message ?? "error";
export type Done<T = object> = ({ ok: true } & T) | { ok: false; code: string };

// TODO(F3): move onto call() and Result when core.ts lands; until then each command returns its own Done.
async function rpc<T>(fn: string, args?: object): Promise<Rpc<T>> {
  const supabase = await createClient();
  return untypedRpc<T>(supabase as never, fn, args);
}

// What the join page shows for a token, for anyone. Null when the link is dead; any other failure throws so the page offers Try again.
export async function getJoinInfo(token: string): Promise<JoinInfo | null> {
  const { data, error } = await rpc<JoinInfo>("join_link_info", { p_token: token });
  if (error && !isDeadLink(error)) throw new Error("join_link_info failed");
  return data && { ...data, groups: data.groups ?? [] };
}

// The admin's two live links.
export async function listJoinLinks(): Promise<JoinLink[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("join_links" as never).select("kind, token").is("revoked_at", null).order("kind", { ascending: false }).limit(2);
  if (error) throw new Error("join_links failed");
  return (data ?? []) as unknown as JoinLink[];
}

// Everyone waiting for an admin, newest first, capped at 200.
export async function listPendingMembers(): Promise<PendingMember[]> {
  const supabase = await createClient();
  const school = (await getMe())?.school?.id;
  if (!school) return [];
  const { data, error } = await supabase.from("people").select("id, full_name, email, role, grade").eq("school_id", school).eq("status", "pending").order("created_at", { ascending: false }).limit(200);
  if (error) throw new Error("pending failed");
  return (data ?? []).map((p) => ({ id: p.id, name: p.full_name, email: p.email, role: p.role as PendingMember["role"], grade: p.grade }));
}

export async function joinWithLink(token: string, grade: number | null, name: string | null = null, profile: JoinProfile = {}): Promise<Done<{ status: string; home: { is_admin: boolean; role: "student" | "staff" } }>> {
  const r = await rpc<{ status: string; is_admin: boolean; role: "student" | "staff" }>("join_with_link", {
    p_token: token, p_grade: grade, p_name: name, p_period: profile.period ?? null, p_group_ids: profile.groupIds?.length ? profile.groupIds : null,
  });
  if (r.error || !r.data) return { ok: false, code: code(r.error) };
  return { ok: true, status: r.data.status, home: r.data };
}

export async function rotateJoinLink(kind: JoinKind): Promise<Done<{ token: string }>> {
  const r = await rpc<string>("join_link_rotate", { p_kind: kind });
  return r.error || !r.data ? { ok: false, code: code(r.error) } : { ok: true, token: r.data };
}

const member = (fn: "approve_member" | "decline_member" | "requeue_member") => async (id: string): Promise<Done> => {
  const r = await rpc<unknown>(fn, { p_person_id: id });
  return r.error ? { ok: false, code: code(r.error) } : { ok: true };
};
export const approveMember = member("approve_member");
export const declineMember = member("decline_member");
export const requeueMember = member("requeue_member");

// What the first-run checklist reads that the console store does not already hold, all head counts with no rows: staff who
// joined (active, beyond the admin who made the school), staff waiting for approval, students who have signed in (a login
// linked to their roster row, which is what a membership records) and whether Canvas is connected.
export async function getStaffSetup(): Promise<{ staff: number; waiting: number; studentsIn: number; canvas: boolean }> {
  const supabase = await createClient();
  const school = (await getMe())?.school?.id;
  if (!school) return { staff: 0, waiting: 0, studentsIn: 0, canvas: false };
  const people = () => supabase.from("people").select("id", { count: "exact", head: true }).eq("school_id", school);
  const n = ({ count, error }: { count: number | null; error: unknown }) => {
    if (error) throw new Error("setup count failed");
    return count ?? 0;
  };
  const [staff, waiting, studentsIn, canvas] = await Promise.all([
    people().eq("role", "staff").eq("status", "active"),
    people().eq("role", "staff").eq("status", "pending"),
    people().eq("role", "student").eq("status", "active").not("auth_user_id", "is", null),
    supabase.from("school_canvas" as never).select("school_id", { count: "exact", head: true }),
  ]);
  return { staff: n(staff), waiting: n(waiting), studentsIn: n(studentsIn), canvas: n(canvas) > 0 };
}

// The caller's own name, class period and group claims after joining. A name replaces only an email left in its place.
export async function setMyProfile(profile: { name?: string | null; period?: number | null; groupIds?: string[] }): Promise<Done> {
  const r = await rpc<unknown>("set_my_profile", { p_name: profile.name ?? null, p_period: profile.period ?? null, p_group_ids: profile.groupIds?.length ? profile.groupIds : null });
  return r.error ? { ok: false, code: code(r.error) } : { ok: true };
}

// A student who signed in with no grade gives their own, once; the database refuses a grade the school does not offer.
export async function setMyGrade(grade: number): Promise<Done> {
  const r = await rpc<unknown>("set_my_grade", { p_grade: grade });
  return r.error ? { ok: false, code: code(r.error) } : { ok: true };
}
