"use server";

import { revalidatePath } from "next/cache";
import { getTimezone } from "@/db";
import { cancelShift as cancelOne } from "@/db/roles";
import { undoBatch } from "@/db/signups";
import { createOnDates, deleteEmptyShifts, editShifts, undoSchedule, type EditItem } from "@/db/schedule";
import type { CreditRule } from "@/db/types";
import { addDays, instant } from "@/lib/time";

export type NewShifts = { title: string; dates: string[]; start: string; end: string; capacity: number; location: string; creditRule: CreditRule };
export type Made = { ok: true; eventId: string; shiftIds: string[]; noSchoolDates: string[]; minimumDays: string[] } | { ok: false; error: string };
export type Undone = { ok: true } | { ok: false; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const WORDS: Record<string, string> = {
  not_a_teacher: "Only admins can create shifts.",
  title_required: "Give the shift a title.",
  bad_times: "The shift has to end after it starts.",
  no_dates: "Pick a date.",
  too_many_dates: "That is too many dates at once. Split them up.",
  too_many_shifts: "That is too many shifts at once. Split them up.",
  not_allowed: "You cannot change this shift.",
  batch_not_found: "Nothing to undo.",
  batch_already_undone: "Already undone.",
  shift_not_found: "That shift is gone.",
  stale: "Someone changed this shift. Reopen it and try again.",
  started: "People have checked in, so its start can't move.",
  below_confirmed: "More students are signed up than that capacity.",
  bad_capacity: "Capacity has to be at least 1.",
  cancelled: "That shift is cancelled.",
  already_cancelled: "That shift is already cancelled.",
  reason_required: "Say why it is cancelled.",
  has_signups: "Someone signed up for this shift, so it can't be deleted. Cancel it instead.",
  has_history: "This shift has history, so it can't be deleted. Cancel it instead.",
  signed_up_since: "Someone already signed up, so those shifts stay.",
};
const say = (e: unknown, fallback: string) => WORDS[e instanceof Error ? e.message : ""] ?? fallback;

export async function createShifts(requestId: string, n: NewShifts): Promise<Made> {
  if (!UUID.test(requestId) || !n.dates.length || n.dates.some((d) => !/^\d{4}-\d\d-\d\d$/.test(d))) return { ok: false, error: "Pick a date." };
  if (!Number.isInteger(n.capacity) || n.capacity < 1) return { ok: false, error: "Capacity has to be at least 1." };
  const roles = [{ roleName: "", quantity: n.capacity, start: n.start, end: n.end, audience: "students" as const, pay: "unpaid" as const }];
  try {
    const r = await createOnDates({ batchId: requestId, title: n.title, dates: n.dates, location: n.location, roles, creditRule: n.creditRule });
    revalidatePath("/shifts");
    return { ok: true, eventId: r.eventId, shiftIds: r.shiftIds, noSchoolDates: r.noSchoolDates, minimumDays: r.minimumDays };
  } catch (e) {
    return { ok: false, error: say(e, "Could not create the shift. Try again.") };
  }
}

// Undo removes the shifts only while nobody has signed up; otherwise they stay and it says so.
export async function undoShifts(batchId: string): Promise<Undone> {
  if (!UUID.test(batchId)) return { ok: false, error: WORDS.batch_not_found };
  try {
    const r = await undoSchedule(batchId);
    revalidatePath("/shifts");
    return r.skipped.length ? { ok: false, error: WORDS.signed_up_since } : { ok: true };
  } catch (e) {
    return e instanceof Error && e.message === "batch_already_undone" ? { ok: true } : { ok: false, error: say(e, "Could not undo. Try again.") };
  }
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const DAY = /^\d{4}-\d\d-\d\d$/;
export type ShiftPatch = { title?: string; date?: string; start?: string; end?: string; capacity?: number; location?: string };
export type Saved = { ok: true } | { ok: false; error: string };

// One shift's edit. Date, start and end travel as school wall time and become real moments here, in the school's zone; an end at 00:00 means midnight after the shift's day.
export async function editShift(requestId: string, shiftId: string, p: ShiftPatch & { from: { date: string; start: string; end: string } }): Promise<Saved> {
  if (!UUID.test(requestId) || !UUID.test(shiftId)) return { ok: false, error: WORDS.shift_not_found };
  const { from, ...to } = p;
  const date = to.date ?? from.date;
  const start = to.start ?? from.start;
  const end = to.end ?? from.end;
  if (!DAY.test(date) || !HHMM.test(start) || !HHMM.test(end)) return { ok: false, error: WORDS.bad_times };
  try {
    const tz = await getTimezone();
    const item: EditItem = { shiftId };
    if (to.date !== undefined || to.start !== undefined || to.end !== undefined) {
      item.start = instant(date, start, tz);
      item.end = instant(end <= start ? addDays(date, 1) : date, end, tz);
    }
    if (to.capacity !== undefined) item.capacity = to.capacity;
    if (to.location !== undefined) item.location = to.location;
    if (to.title !== undefined) item.title = to.title;
    const r = await editShifts([item], { batchId: requestId });
    const why = r.skipped.find((s) => s.reason !== "no_change");
    if (!r.applied && why) return { ok: false, error: say(new Error(why.reason), "Could not save the shift. Try again.") };
    revalidatePath("/shifts");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: say(e, "Could not save the shift. Try again.") };
  }
}

// Texts the confirmed students that it is off and frees everyone else; the texts wait 2 minutes so Undo can pull them back.
export async function cancelShift(requestId: string, shiftId: string, reason: string): Promise<Saved> {
  if (!UUID.test(requestId) || !UUID.test(shiftId)) return { ok: false, error: WORDS.shift_not_found };
  if (!reason.trim()) return { ok: false, error: WORDS.reason_required };
  try {
    await cancelOne(requestId, shiftId, reason.trim(), false);
    revalidatePath("/shifts");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: say(e, "Could not cancel the shift. Try again.") };
  }
}

// Puts the shift and its students back and voids the cancel texts not yet sent; one already sent is not followed by another.
export async function undoCancel(batchId: string): Promise<Undone> {
  if (!UUID.test(batchId)) return { ok: false, error: WORDS.batch_not_found };
  try {
    const r = await undoBatch(batchId, "Cancel undone");
    revalidatePath("/shifts");
    return r.skipped.length ? { ok: false, error: "Some students could not be put back." } : { ok: true };
  } catch (e) {
    return e instanceof Error && e.message === "batch_already_undone" ? { ok: true } : { ok: false, error: say(e, "Could not undo. Try again.") };
  }
}

// Only a shift nobody ever signed up for goes; the database refuses the rest.
export async function deleteShift(requestId: string, shiftId: string): Promise<Saved> {
  if (!UUID.test(requestId) || !UUID.test(shiftId)) return { ok: false, error: WORDS.shift_not_found };
  try {
    const r = await deleteEmptyShifts([shiftId], requestId);
    if (!r.applied && r.skipped.length) return { ok: false, error: say(new Error(r.skipped[0].reason), "Could not delete the shift. Try again.") };
    revalidatePath("/shifts");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: say(e, "Could not delete the shift. Try again.") };
  }
}
