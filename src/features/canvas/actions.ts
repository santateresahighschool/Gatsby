"use server";

import { revalidatePath } from "next/cache";
import { getCanvasAccess, removeSchoolCanvas, saveSchoolCanvas, setCanvasSender, setCanvasTarget, type CanvasAccess } from "@/db/school-canvas";
import { getMe } from "@/features/auth/session";
import type { Result } from "@/lib/write";
import { CANVAS_COPY, checkCanvas, type CanvasCode } from "./check";
import { listCanvasAssignments, pullCanvasRoster } from "./api";
import { sealToken } from "./seal";

export type ConnectResult = { ok: true; courseName: string; students: number | null } | { ok: false; error: string; field?: "token" | "address" };
const FIELD: Partial<Record<CanvasCode, "token" | "address">> = { bad_url: "address", no_course: "address", wrong_course: "address", not_canvas: "address", unreachable: "address", no_token: "token", bad_token: "token", no_permission: "token" };
const FAILED = "Could not save the connection. Try again.";
const NOT_HOLDER = "Canvas was connected by another admin, and only they can change it.";
const CODES: Record<string, string> = { not_token_holder: NOT_HOLDER, not_an_admin: "Only an admin can do that.", not_connected: "Connect Canvas first.", bad_sender: "That person cannot be given this.", bad_assignment: "Pick an assignment from the list." };
const said = (code: string, fallback: string) => CODES[code] ?? fallback;

// Checks the token against the course (read-only), seals it and saves it. The token never leaves the server again.
export async function connectCanvas(courseUrl: string, token: string): Promise<ConnectResult> {
  if (!(await getMe())?.person.is_admin) return { ok: false, error: "Only an admin can connect Canvas." };
  const c = await checkCanvas(String(courseUrl ?? ""), String(token ?? ""));
  if (!c.ok) return { ok: false, error: CANVAS_COPY[c.code], field: FIELD[c.code] };
  const saved = await saveSchoolCanvas(c.baseUrl, c.courseId, c.courseName, sealToken(String(token).trim(), process.env.SUPABASE_SERVICE_ROLE_KEY!));
  if (!saved.ok) return { ok: false, error: said(saved.code, FAILED) };
  revalidatePath("/teacher");
  return { ok: true, courseName: c.courseName, students: c.students };
}

// Disconnecting deletes the sealed token with the row, so there is no Undo (it would need the token again).
export async function disconnectCanvas(): Promise<Result> {
  const r = await removeSchoolCanvas();
  if (!r.ok) return { ok: false, error: said(r.code, "Could not disconnect Canvas. Try again.") };
  revalidatePath("/teacher");
  return { ok: true };
}

// Reads the connected course's students and sections with the saved token. Names and emails pass through to the caller
// only: nothing is stored, logged or cached (ADR 0041, 0078).
export async function pullRoster() {
  const me = await getMe();
  if (!me?.person.is_admin) return { ok: false as const, error: "Only an admin can pull a roster." };
  return pullCanvasRoster(me.person.school_id);
}

export const canvasAccess = async (): Promise<CanvasAccess | null> => getCanvasAccess();

// The assignments of the connected course, for the holder's picker. Only the holder is shown the picker, and the save is checked again in SQL.
export async function canvasAssignments() {
  const [me, access] = await Promise.all([getMe(), getCanvasAccess()]);
  if (!me?.person.is_admin || !access?.connected || !access.holder) return { ok: false as const, error: NOT_HOLDER };
  return listCanvasAssignments(me.person.school_id);
}

// Saves the pick by its Canvas id; the name is read back from Canvas here, never taken from the browser.
export async function chooseCanvasTarget(id: number | null): Promise<Result> {
  let name: string | null = null;
  if (id !== null) {
    const r = await canvasAssignments();
    const hit = r.ok ? r.assignments.find((a) => a.id === Number(id)) : null;
    if (!hit) return { ok: false, error: r.ok ? CODES.bad_assignment : r.error };
    name = hit.name;
  }
  const done = await setCanvasTarget(id === null ? null : Number(id), name);
  if (!done.ok) return { ok: false, error: said(done.code, "Could not save the pick. Try again.") };
  revalidatePath("/teacher");
  return { ok: true };
}

// The holder lets another admin send grades, or takes it back. The token is never part of it.
export async function allowCanvasSender(person: string, on: boolean): Promise<Result> {
  const done = await setCanvasSender(String(person), !!on);
  return done.ok ? { ok: true } : { ok: false, error: said(done.code, "Could not change that. Try again.") };
}
