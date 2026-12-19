"use server";

// Assigning people to a shift (onb3 ask D). Each action calls the db door and returns a result the screen can show.
import { revalidatePath } from "next/cache";
import { answerAssignment, assignToShift, listAssignable, listAssigned, previousAssignees, unassignFromShift } from "@/db/assignments";
import type { AssignAnswer, Assignable, Assigned } from "@/db/types";
import { reasonOf, say } from "@/features/student/errors";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const WORDS: Record<string, string> = {
  not_allowed: "You cannot assign people to this shift.",
  shift_cancelled: "This shift was cancelled.",
  no_people: "Pick at least one person.",
  too_many_people: "That is too many people at once. Split them up.",
};
const words = (e: unknown) => {
  const m = e instanceof Error ? e.message : "";
  return WORDS[m] ?? say(reasonOf(m));
};

export type Roster = { ok: true; assigned: Assigned[]; people: Assignable[]; previous: { date: string; ids: string[] } | null } | { ok: false; error: string };
export type Assigns = { ok: true; added: string[]; skipped: number } | { ok: false; error: string };
export type Plain = { ok: true } | { ok: false; error: string };
export type Answered = { ok: true; answer: AssignAnswer; slot: "confirmed" | "waitlist" | null } | { ok: false; error: string };

export async function loadRoster(shiftId: string): Promise<Roster> {
  if (!UUID.test(shiftId)) return { ok: false, error: say("shift_not_found") };
  try {
    // The last-time crew is a nicety: if it cannot load, the roster still opens.
    const [assigned, people, previous] = await Promise.all([listAssigned(shiftId), listAssignable(shiftId), previousAssignees(shiftId).catch(() => null)]);
    return { ok: true, assigned, people, previous };
  } catch (e) {
    return { ok: false, error: words(e) };
  }
}

export async function assign(shiftId: string, personIds: string[]): Promise<Assigns> {
  if (!UUID.test(shiftId) || !personIds.length || personIds.some((p) => !UUID.test(p))) return { ok: false, error: WORDS.no_people };
  try {
    const r = await assignToShift(shiftId, personIds);
    revalidatePath("/shifts");
    return { ok: true, added: r.added, skipped: r.skipped.length };
  } catch (e) {
    return { ok: false, error: words(e) };
  }
}

export async function unassign(assignmentIds: string[]): Promise<Plain> {
  if (!assignmentIds.length || assignmentIds.some((p) => !UUID.test(p))) return { ok: true };
  try {
    await unassignFromShift(assignmentIds);
    revalidatePath("/shifts");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: words(e) };
  }
}

// The person's own answer, from the Shifts tab.
export async function answer(assignmentId: string, to: "yes" | "no" | "maybe"): Promise<Answered> {
  if (!UUID.test(assignmentId) || !["yes", "no", "maybe"].includes(to)) return { ok: false, error: say("error") };
  try {
    const a = await answerAssignment(assignmentId, to);
    revalidatePath("/shifts");
    revalidatePath("/hours");
    return { ok: true, ...a };
  } catch (e) {
    return { ok: false, error: words(e) };
  }
}
