"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { getStaffOnNight } from "@/db/duties";
import { requirePerson } from "@/features/auth/session";
import { createClient } from "@/lib/supabase/server";

// Staff writes (ADR 0030). Each returns a Result instead of throwing so the optimistic row can revert in place.
// Shaped like the feedback kit's Commit (PR #38, src/lib/write.ts) so these drop into write() unchanged.
export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };
type Signup = { id: string; slot: "confirmed" | "waitlist"; position: number | null };

async function rpc(fn: string, args: object) {
  await requirePerson();
  const db = (await createClient()) as unknown as SupabaseClient;
  return db.rpc(fn, args);
}

async function position(id: string, shiftId: string, slot: string): Promise<number | null> {
  if (slot !== "waitlist") return null;
  const db = (await createClient()) as unknown as SupabaseClient;
  const { data } = await db.from("signups").select("id").eq("shift_id", shiftId).eq("state", "active").eq("slot", "waitlist").order("seq");
  const i = (data ?? []).findIndex((r: { id: string }) => r.id === id);
  return i < 0 ? null : i + 1;
}

const fail = (e: { message: string }) => ({ ok: false as const, error: e.message.replace(/^.*?(\w+)$/, "$1") });

// Claim runs sign_up; the request id makes a retry after a dropped connection return the same signup.
export async function claimShift(shiftId: string, requestId: string): Promise<Result<{ signup: Signup }>> {
  const { data, error } = await rpc("sign_up", { p_shift_id: shiftId, p_request_id: requestId });
  if (error) return fail(error);
  const row = data as { id: string; slot: Signup["slot"]; shift_id: string };
  return { ok: true, signup: { id: row.id, slot: row.slot, position: await position(row.id, row.shift_id, row.slot) } };
}

// Drop through staff_drop, which asks for a reason inside the cutoff and tells the admins.
export async function dropDuty(signupId: string, reason?: string): Promise<Result> {
  const { error } = await rpc("staff_drop", { p_signup: signupId, p_reason: reason?.trim() || null });
  return error ? fail(error) : { ok: true };
}

// Undo of a drop signs up again (maybe onto the waitlist) and withdraws any late-drop alert.
export async function undoDrop(signupId: string, requestId: string): Promise<Result<{ signup: Signup }>> {
  const { data, error } = await rpc("undo_staff_drop", { p_signup: signupId, p_request_id: requestId });
  if (error) return fail(error);
  const row = data as { id: string; slot: Signup["slot"]; shift_id: string };
  return { ok: true, signup: { id: row.id, slot: row.slot, position: await position(row.id, row.shift_id, row.slot) } };
}

// An admin clears a late-drop alert from the Today strip.
export async function seeStaffAlert(id: string): Promise<Result> {
  const { error } = await rpc("see_staff_alert", { p_id: id });
  return error ? fail(error) : { ok: true };
}

// Who else from staff is on a shift's night, for the shift sheet ("First L." only, never students).
export async function staffOnNight(shiftId: string): Promise<{ name: string; role: string }[]> {
  await requirePerson();
  return getStaffOnNight(shiftId);
}
