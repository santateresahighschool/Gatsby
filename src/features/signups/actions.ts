"use server";

import { getTimezone } from "@/db";
import { grantHours } from "@/db/roles";
import { batchItems, bulkAddToShift, bulkRemove, bulkReview, promotedBy, setSession, undoBatch, type BatchItem } from "@/db/signups";
import type { BatchResult } from "@/db/types";
import { zonedToUtc } from "@/features/texts/rules";
import { UUID, refused, say, wordsFor } from "./words";

export type Skip = { id: string; reason: string };
export type Wrote = { ok: true; batchId: string; applied: number; skipped: Skip[]; items: BatchItem[]; promoted: string[] } | { ok: false; error: string };
export type Plain = { ok: true } | { ok: false; error: string };

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const DAY = /^(\d{4})-(\d\d)-(\d\d)$/;

// Nothing applied means the first reason is the answer; a partial result goes back with its skipped ids so the screen puts those rows back.
async function wrote(run: () => Promise<BatchResult>, withItems = false): Promise<Wrote> {
  try {
    const r = await run();
    const skipped = refused(r.skipped);
    if (r.applied === 0 && skipped.length) return { ok: false, error: wordsFor(skipped[0].reason) };
    // The write is already in the database: a failed read of its new ids must not turn it into a failure.
    const items = withItems ? await batchItems(r.batch_id).catch(() => []) : [];
    return { ok: true, batchId: r.batch_id, applied: r.applied, skipped, items, promoted: [] };
  } catch (e) {
    return { ok: false, error: say(e) };
  }
}

const bad = (requestId: string, ids: string[]) => !UUID.test(requestId) || !ids.length || ids.some((i) => !UUID.test(i));

export async function reviewSignups(requestId: string, ids: string[], present: boolean): Promise<Wrote> {
  return bad(requestId, ids) ? { ok: false, error: "Nothing to mark." } : wrote(() => bulkReview(requestId, ids, present));
}

export async function removeSignups(requestId: string, ids: string[]): Promise<Wrote> {
  if (bad(requestId, ids)) return { ok: false, error: "Nothing to remove." };
  const r = await wrote(() => bulkRemove(requestId, ids, "Removed from the console"));
  // Freed seats are filled by the database (unless the promotion cutoff has passed), so the screen asks who moved up instead of guessing.
  return r.ok && r.applied > 0 ? { ...r, promoted: await promotedBy(r.batchId, ids).catch(() => []) } : r;
}

export async function addSignups(requestId: string, shiftId: string, studentIds: string[]): Promise<Wrote> {
  return bad(requestId, [shiftId, ...studentIds]) ? { ok: false, error: "Nothing to add." } : wrote(() => bulkAddToShift(requestId, shiftId, studentIds), true);
}

export async function addHours(requestId: string, studentIds: string[], delta: number, reason: string): Promise<Wrote> {
  if (bad(requestId, studentIds) || !Number.isFinite(delta) || !reason.trim()) return { ok: false, error: "Nothing to add." };
  return wrote(() => grantHours(requestId, studentIds, delta, reason.trim()), true);
}

// Undo takes the whole batch back; a row that moved on since is skipped, and then it says so instead of claiming success.
export async function undoSignupBatch(batchId: string): Promise<Plain> {
  if (!UUID.test(batchId)) return { ok: false, error: wordsFor("batch_not_found") };
  try {
    const r = await undoBatch(batchId, "Undone from the console");
    return r.skipped.length ? { ok: false, error: "Some of it could not be undone." } : { ok: true };
  } catch (e) {
    return e instanceof Error && e.message === "batch_already_undone" ? { ok: true } : { ok: false, error: say(e, "Could not undo. Try again.") };
  }
}

// Times arrive as school-local HH:MM on the shift's date; the database holds absolute timestamps. Check-out null leaves the shift open.
export async function setTimes(signupId: string, date: string, checkedIn: string, checkedOut: string | null): Promise<Plain> {
  const d = DAY.exec(date);
  if (!UUID.test(signupId) || !d || !HHMM.test(checkedIn) || (checkedOut !== null && !HHMM.test(checkedOut))) return { ok: false, error: "Pick a time." };
  if (checkedOut !== null && checkedOut <= checkedIn) return { ok: false, error: wordsFor("bad_times") };
  try {
    const tz = await getTimezone();
    const at = (hm: string) => zonedToUtc(+d[1], +d[2], +d[3], +hm.slice(0, 2), +hm.slice(3), tz).toISOString();
    await setSession(signupId, at(checkedIn), checkedOut === null ? null : at(checkedOut));
    return { ok: true };
  } catch (e) {
    return { ok: false, error: say(e) };
  }
}
