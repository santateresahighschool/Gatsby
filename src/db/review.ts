// Review decisions (pilot rules, part B). One call marks a group present or absent as one batch the server claims by id,
// so a replay with the same id returns the stored result instead of doing the work twice. Flagged rows are included
// because the teacher picked each one by hand.
import { createClient } from "@/lib/supabase/server";
import type { BatchResult } from "./types";

export async function bulkReview(batchId: string, signupIds: string[], present: boolean): Promise<BatchResult> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("bulk_review", { p_batch_id: batchId, p_signup_ids: signupIds, p_present: present, p_include_flagged: true });
  if (error || !data) throw new Error(error?.message ?? "no_data");
  return data as BatchResult;
}

export type RawRequest = { id: string; hours: number | string; description: string; signup_id: string | null; created_at: string; people: { full_name: string } | { full_name: string }[] | null };

// Student hour requests and This-is-wrong reports still waiting, for this school (RLS limits a teacher to their own school).
export async function pendingRequests(): Promise<RawRequest[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("hours_requests")
    .select("id, hours, description, signup_id, created_at, people!hours_requests_person_id_fkey(full_name)")
    .eq("status", "pending")
    .order("created_at")
    .limit(200);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as RawRequest[];
}

// How many requests wait, for the Review badge; head-only so it never pulls rows.
export async function pendingRequestCount(): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase.from("hours_requests").select("id", { count: "exact", head: true }).eq("status", "pending");
  if (error) return 0;
  return count ?? 0;
}

// Approve credits the ledger (and marks a reported shift present); reject keeps the note the student reads. Returns the error code, if any.
export async function reviewRequest(id: string, approve: boolean, note?: string): Promise<string | undefined> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("review_hours_request", { p_request_id: id, p_approve: approve, p_note: note });
  return error?.message;
}
