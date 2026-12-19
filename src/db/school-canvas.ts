import "server-only";
import { untypedRpc } from "@/features/auth/untyped-rpc";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

// The one Canvas course a school connects (ADR 0056). The sealed token is never selected here: the signed-in role has no
// grant on it, and only the server's service role reads it for the Canvas worker.
export type CanvasConnection = { base_url: string; course_id: number; course_name: string; validated_at: string };
export type CanvasDone = { ok: true } | { ok: false; code: string };

// TODO(F3): move onto call() and Result when core.ts lands.
async function rpc(fn: string, args?: object): Promise<CanvasDone> {
  const supabase = await createClient();
  const { error } = await untypedRpc<unknown>(supabase as never, fn, args);
  return error ? { ok: false, code: (error as { message?: string }).message ?? "error" } : { ok: true };
}

// The school's connection, or null. Only an admin's read returns the row.
export async function getCanvasConnection(): Promise<CanvasConnection | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("school_canvas" as never).select("base_url, course_id, course_name, validated_at").limit(1).maybeSingle();
  if (error) throw new Error("school_canvas failed");
  return (data as unknown as CanvasConnection | null) ?? null;
}

// What the Canvas panel and the grade sender need to know about the signed-in admin (ADR 0079), from one RPC. Never the token.
export type CanvasAccess =
  | { connected: false }
  | { connected: true; course_name: string; holder: boolean; can_send: boolean; holder_name: string | null; target: { id: number; name: string } | null; admins: { id: string; name: string; can_send: boolean }[] };

export async function getCanvasAccess(): Promise<CanvasAccess | null> {
  const { data, error } = await untypedRpc<CanvasAccess>((await createClient()) as never, "canvas_access");
  return error ? null : data;
}

export const setCanvasTarget = (id: number | null, name: string | null) => rpc("set_canvas_target", { p_assignment_id: id, p_name: name });
export const setCanvasSender = (person: string, on: boolean) => rpc("set_canvas_sender", { p_person: person, p_on: on });

export const saveSchoolCanvas = (baseUrl: string, courseId: number, courseName: string, tokenSealed: string) =>
  rpc("save_school_canvas", { p_base_url: baseUrl, p_course_id: courseId, p_course_name: courseName, p_token_sealed: tokenSealed });

export const removeSchoolCanvas = () => rpc("remove_school_canvas");

// Sets the article a school came from, once. A failure is returned, never thrown, because the school starts either way.
export const setSchoolSource = (source: string) => rpc("set_school_source", { p_source: source });

// The sealed token of one school, for server code that calls Canvas for that school. Service role only: the signed-in
// role has no grant on the column. Never return this to a client.
export async function getSealedCanvas(schoolId: string): Promise<{ baseUrl: string; courseId: number; sealed: string } | null> {
  const { data, error } = await createAdminClient().from("school_canvas" as never).select("base_url, course_id, token_sealed").eq("school_id", schoolId).maybeSingle();
  if (error) throw new Error("school_canvas failed");
  const r = data as unknown as { base_url: string; course_id: number; token_sealed: string } | null;
  return r && { baseUrl: r.base_url, courseId: r.course_id, sealed: r.token_sealed };
}
