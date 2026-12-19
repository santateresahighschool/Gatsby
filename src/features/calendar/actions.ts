"use server";

import { revalidatePath } from "next/cache";
import { createOnDates, undoSchedule } from "@/db/schedule";
import type { CreditRule } from "@/db/types";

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
