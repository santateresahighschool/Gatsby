// Signup writes from the teacher console (ADR 0036). Each bulk call is idempotent on its batch id, skips bad items with a reason, and can be undone as a whole.
import { createClient } from "@/lib/supabase/server";
import type { BatchResult } from "./types";

const must = <T>(r: { data: T | null; error: { message: string } | null }): T => {
  if (r.error || r.data === null) throw new Error(r.error?.message ?? "no_data");
  return r.data;
};

type Raw = { batch_id: string; applied: number; skipped?: { id: string; reason: string }[] };
const result = (r: unknown): BatchResult => {
  const x = r as Raw;
  return { batch_id: x.batch_id, applied: x.applied, skipped: x.skipped ?? [] };
};

// Console marks count flagged rows too: the teacher is looking at them and decided.
export async function bulkReview(batchId: string, signupIds: string[], present: boolean): Promise<BatchResult> {
  const supabase = await createClient();
  return result(must(await supabase.rpc("bulk_review", { p_batch_id: batchId, p_signup_ids: signupIds, p_present: present, p_include_flagged: true })));
}

export async function bulkRemove(batchId: string, signupIds: string[], reason: string): Promise<BatchResult> {
  const supabase = await createClient();
  return result(must(await supabase.rpc("bulk_remove", { p_batch_id: batchId, p_signup_ids: signupIds, p_reason: reason })));
}

export async function bulkAddToShift(batchId: string, shiftId: string, personIds: string[]): Promise<BatchResult> {
  const supabase = await createClient();
  return result(must(await supabase.rpc("bulk_add_to_shift", { p_batch_id: batchId, p_shift_id: shiftId, p_person_ids: personIds })));
}

export async function undoBatch(batchId: string, reason: string): Promise<{ reverted: number; skipped: { id: string; reason: string }[] }> {
  const supabase = await createClient();
  const r = must(await supabase.rpc("undo_batch", { p_batch_id: batchId, p_reason: reason })) as { reverted: number; skipped?: { id: string; reason: string }[] };
  return { reverted: r.reverted, skipped: r.skipped ?? [] };
}

// What one batch touched: the new signup or hours-entry id, with the person it was made for.
export type BatchItem = { signupId: string | null; entryId: string | null; personId: string | null; slot: string | null };
export async function batchItems(batchId: string): Promise<BatchItem[]> {
  const supabase = await createClient();
  const rows = must(await supabase.from("batch_items").select("signup_id, entry_id, before").eq("batch_id", batchId).order("id"));
  return rows.map((r) => {
    const b = (r.before ?? {}) as { person_id?: string; slot?: string };
    return { signupId: r.signup_id, entryId: r.entry_id, personId: b.person_id ?? null, slot: b.slot ?? null };
  });
}

// Who the database moved up from the waitlist because this batch freed seats: promotions share the batch's transaction time.
export async function promotedBy(batchId: string, signupIds: string[]): Promise<string[]> {
  const supabase = await createClient();
  const { data: batch } = await supabase.from("batches").select("created_at").eq("id", batchId).single();
  if (!batch) return [];
  const shifts = must(await supabase.from("signups").select("shift_id").in("id", signupIds));
  const rows = must(
    await supabase.from("signups").select("id").in("shift_id", [...new Set(shifts.map((s) => s.shift_id))]).eq("state", "active").eq("slot", "confirmed").gte("promoted_at", batch.created_at),
  );
  return rows.map((r) => r.id);
}

// Both times are absolute; out null leaves the shift open. The database refuses a missing check-in.
export async function setSession(signupId: string, checkedIn: string, checkedOut: string | null): Promise<void> {
  const supabase = await createClient();
  must(await supabase.rpc("teacher_set_session", { p_signup_id: signupId, p_in: checkedIn, p_out: checkedOut as string }));
}
