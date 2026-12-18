// Typed doors to the curve and batch functions of ADR 0019. The generated database types predate them, so the
// calls go through one small helper and the shapes are written by hand. Nothing here calls Canvas.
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

async function call<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const supabase = await createClient();
  const { data, error } = await (supabase.rpc as unknown as (f: string, a: unknown) => Promise<{ data: T | null; error: { message: string } | null }>)(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export const curveState = (assignment: string) => call<CurveState>("curve_state", { p_assignment: assignment });
export const freezeCurve = (assignment: string, reason?: string) => call<unknown>("freeze_curve", { p_assignment: assignment, p_reason: reason ?? null });
export const unfreezeCurve = (assignment: string, reason: string) => call<unknown>("unfreeze_curve", { p_assignment: assignment, p_reason: reason });

export const setOverride = (assignment: string, person: string, kind: "excused" | "fixed", score: number | null, reason: string) =>
  call<unknown>("set_canvas_override", { p_assignment: assignment, p_person: person, p_kind: kind, p_score: score, p_reason: reason });
export const clearOverride = (assignment: string, person: string) => call<void>("clear_canvas_override", { p_assignment: assignment, p_person: person });

/** The Canvas values must be read from Canvas by the server, never taken from the browser. */
export const previewBatch = (batch: string, assignment: string, canvas: CanvasScore[]) =>
  call<BatchView>("preview_canvas_batch", { p_batch: batch, p_assignment: assignment, p_canvas: canvas });
export const confirmBatch = (batch: string, current: CanvasScore[], persons?: string[]) =>
  call<{ id: string; status: BatchStatus; send_after: string }>("confirm_canvas_batch", { p_batch: batch, p_current: current, p_persons: persons ?? null });
export const undoBatch = (batch: string, newBatch: string) => call<{ id: string; status: BatchStatus }>("undo_canvas_batch", { p_batch: batch, p_new: newBatch });
