// Typed doors to the curve and batch functions of ADR 0019. The generated database types predate them, so the
// calls go through one small helper and the shapes are written by hand. Nothing here calls Canvas.
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type CanvasScore = { canvas_user_id: number; score: number | null; excused: boolean };
export type CurveState = {
  target: number;
  source: "live" | "frozen" | "prior";
  median: number | null;
  members: number;
  elapsed: number;
  prior_target: number | null;
  floor: number;
  ceiling: number;
  frozen_at: string | null;
  freeze_reason: string | null;
  due_at: string | null;
};
export type BatchGroup = "new" | "up" | "down" | "drift" | "unchanged" | "unlinked" | "left" | "undo";
export type BatchRow = {
  person_id: string;
  cu: number | null;
  grp: BatchGroup;
  include: boolean;
  hours: number;
  score: number | null;
  excused: boolean;
  canvas_score: number | null;
  canvas_excused: boolean;
  personal_target: number | null;
  override: "excused" | "fixed" | null;
  target_drop: boolean;
};
export type BatchStatus = "previewed" | "sending" | "done" | "failed" | "undone";
export type BatchView = {
  id: string;
  assignment_id: string;
  status: BatchStatus;
  undo_of: string | null;
  target: number;
  previous_target: number | null;
  counts: Record<string, number>;
  unlinked_canvas: CanvasScore[];
  confirmed_at: string | null;
  send_after: string | null;
  rows: BatchRow[];
};

type Rpc = (f: string, a: unknown) => Promise<{ data: unknown; error: { message: string } | null }>;

async function run<T>(rpc: Rpc, fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

async function call<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const supabase = await createClient();
  return run<T>(supabase.rpc.bind(supabase) as unknown as Rpc, fn, args);
}

/**
 * Preview and confirm are granted to the service role only, because they take the Canvas values as an argument and
 * a browser must never supply those. The user's own client proves the caller is an active teacher first; the
 * service client then runs the function for that teacher with the Canvas data the server fetched.
 */
async function asTeacher<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const supabase = await createClient();
  const rpc = supabase.rpc.bind(supabase) as unknown as Rpc;
  if (!(await run<boolean>(rpc, "is_teacher", {}))) throw new Error("not_a_teacher");
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("not_a_teacher");
  const { data: me, error } = await supabase.from("people").select("id").eq("auth_user_id", auth.user.id).maybeSingle();
  if (error || !me) throw new Error("not_a_teacher");
  const admin = createAdminClient();
  return run<T>(admin.rpc.bind(admin) as unknown as Rpc, fn, { p_teacher: me.id, ...args });
}

export const curveState = (assignment: string) => call<CurveState>("curve_state", { p_assignment: assignment });
export const freezeCurve = (assignment: string, reason?: string) => call<unknown>("freeze_curve", { p_assignment: assignment, p_reason: reason ?? null });
export const unfreezeCurve = (assignment: string, reason: string) => call<unknown>("unfreeze_curve", { p_assignment: assignment, p_reason: reason });

export const setOverride = (assignment: string, person: string, kind: "excused" | "fixed", score: number | null, reason: string) =>
  call<unknown>("set_canvas_override", { p_assignment: assignment, p_person: person, p_kind: kind, p_score: score, p_reason: reason });
export const clearOverride = (assignment: string, person: string) => call<void>("clear_canvas_override", { p_assignment: assignment, p_person: person });

/** The Canvas values must be read from Canvas by the server, never taken from the browser. */
export const previewBatch = (batch: string, assignment: string, canvas: CanvasScore[]) =>
  asTeacher<BatchView>("preview_canvas_batch", { p_batch: batch, p_assignment: assignment, p_canvas: canvas });
export const confirmBatch = (batch: string, current: CanvasScore[], persons?: string[]) =>
  asTeacher<{ id: string; status: BatchStatus; send_after: string }>("confirm_canvas_batch", { p_batch: batch, p_current: current, p_persons: persons ?? null });
export const undoBatch = (batch: string, newBatch: string) => call<{ id: string; status: BatchStatus }>("undo_canvas_batch", { p_batch: batch, p_new: newBatch });
