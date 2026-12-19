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
