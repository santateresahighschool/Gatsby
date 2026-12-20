"use server";

import { revalidatePath } from "next/cache";
import { bulkReview, reviewRequest } from "@/db/review";
import { reasonError, requestOutcome } from "./requests-rules";
import { pairId, type Skipped } from "./stage";

export type Confirmed = { ok: true; skipped: Skipped[] } | { ok: false; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const WORDS: Record<string, string> = {
  not_a_teacher: "Only admins can confirm attendance.",
  batch_too_large: "That is too many decisions at once. Confirm fewer cards.",
  batch_id_in_use: "That confirmation was already used. Reload and try again.",
};

// The two batches ride one request id (present on it, absent on its pair). A row the server refuses for a real reason
// (shift not started, gone) is returned with its reason so the screen leaves it in the queue and says why; "no_change" means it already matched.
export async function confirmReview(requestId: string, present: string[], absent: string[]): Promise<Confirmed> {
  if (!UUID.test(requestId)) return { ok: false, error: "Could not save. Try again." };
  try {
    const left = present.length ? await bulkReview(requestId, present, true) : { skipped: [] };
    const gone = absent.length ? await bulkReview(pairId(requestId), absent, false) : { skipped: [] };
    revalidatePath("/teacher/review");
    return { ok: true, skipped: [...left.skipped, ...gone.skipped].filter((s) => s.reason !== "no_change") };
  } catch (e) {
    return { ok: false, error: WORDS[e instanceof Error ? e.message : ""] ?? "Could not save. Try again." };
  }
}

// One student request: approve, or reject with the reason the student sees. Idempotent on replay: a decided request answers ok.
export async function decideRequest(id: string, approve: boolean, note?: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!UUID.test(id)) return { ok: false, error: "Could not save. Try again." };
  const bad = approve ? undefined : reasonError(note);
  if (bad) return { ok: false, error: bad };
  try {
    const r = requestOutcome(await reviewRequest(id, approve, approve ? undefined : note!.trim()));
    if (r.ok) revalidatePath("/teacher/review");
    return r;
  } catch {
    return { ok: false, error: "Could not save. Try again." };
  }
}
