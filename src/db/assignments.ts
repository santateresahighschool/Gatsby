// Assignments (onb3 ask D): an admin asks people to take a shift and each answers. Every call acts as the signed-in person, and Postgres decides who may.
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import type { AssignAnswer, Assignable, Assigned, MyAssignment } from "./types";

const rpc = async <T>(fn: string, args: Record<string, unknown> = {}): Promise<T> => {
  const { data, error } = await ((await createClient()) as unknown as SupabaseClient).rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
};

type Row = Record<string, unknown>;

export async function assignToShift(shiftId: string, personIds: string[]): Promise<{ added: string[]; skipped: { id: string; reason: string }[] }> {
  return rpc("assign_to_shift", { p_shift_id: shiftId, p_person_ids: personIds });
}

export async function unassignFromShift(assignmentIds: string[]): Promise<number> {
  return rpc("unassign_from_shift", { p_assignment_ids: assignmentIds });
}

export async function answerAssignment(assignmentId: string, answer: Exclude<AssignAnswer, "pending">): Promise<{ answer: AssignAnswer; slot: "confirmed" | "waitlist" | null }> {
  const r = await rpc<Row>("answer_assignment", { p_assignment_id: assignmentId, p_answer: answer, p_via: "app" });
  return { answer: r.answer as AssignAnswer, slot: (r.slot as "confirmed" | "waitlist" | null) ?? null };
}

export async function listAssigned(shiftId: string): Promise<Assigned[]> {
  const rows = await rpc<Row[]>("shift_assignment_list", { p_shift_id: shiftId });
  return rows.map((r) => ({ id: r.id as string, personId: r.person_id as string, name: r.name as string, role: r.role as Assigned["role"], grade: (r.grade as number | null) ?? null, answer: r.answer as AssignAnswer, answeredAt: (r.answered_at as string | null) ?? null, via: (r.answered_via as Assigned["via"]) ?? null }));
}

export async function listAssignable(shiftId: string): Promise<Assignable[]> {
  const rows = await rpc<Row[]>("assignable_people", { p_shift_id: shiftId });
  return rows.map((r) => ({ personId: r.person_id as string, name: r.name as string, role: r.role as Assignable["role"], grade: (r.grade as number | null) ?? null, answer: (r.answer as AssignAnswer | null) ?? null }));
}

export async function getMyAssignments(): Promise<MyAssignment[]> {
  const rows = await rpc<Row[]>("my_assignments");
  return rows.map((r) => ({ id: r.id as string, shiftId: r.shift_id as string, title: r.title as string, location: (r.location as string) ?? "", startsAt: r.starts_at as string, endsAt: r.ends_at as string, answer: r.answer as AssignAnswer, assignedBy: (r.assigned_by as string) ?? "" }));
}

// The people on the nearest earlier shift of the same event, for the "Same as last time" chip.
export async function previousAssignees(shiftId: string): Promise<{ date: string; ids: string[] } | null> {
  const rows = await rpc<Row[]>("previous_assignees", { p_shift_id: shiftId });
  if (!rows.length) return null;
  return { date: rows[0].on_date as string, ids: rows.map((r) => r.person_id as string) };
}
