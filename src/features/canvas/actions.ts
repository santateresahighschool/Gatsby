"use server";

import { revalidatePath } from "next/cache";
import { removeSchoolCanvas, saveSchoolCanvas } from "@/db/school-canvas";
import { getMe } from "@/features/auth/session";
import type { Result } from "@/lib/write";
import { CANVAS_COPY, checkCanvas, type CanvasCode } from "./check";
import { pullCanvasRoster } from "./api";
import { sealToken } from "./seal";

export type ConnectResult = { ok: true; courseName: string; students: number | null } | { ok: false; error: string; field?: "token" | "address" };
const FIELD: Partial<Record<CanvasCode, "token" | "address">> = { bad_url: "address", no_course: "address", wrong_course: "address", not_canvas: "address", unreachable: "address", no_token: "token", bad_token: "token", no_permission: "token" };
const FAILED = "Could not save the connection. Try again.";

// Checks the token against the course (read-only), seals it and saves it. The token never leaves the server again.
export async function connectCanvas(courseUrl: string, token: string): Promise<ConnectResult> {
  if (!(await getMe())?.person.is_admin) return { ok: false, error: "Only an admin can connect Canvas." };
  const c = await checkCanvas(String(courseUrl ?? ""), String(token ?? ""));
  if (!c.ok) return { ok: false, error: CANVAS_COPY[c.code], field: FIELD[c.code] };
  const saved = await saveSchoolCanvas(c.baseUrl, c.courseId, c.courseName, sealToken(String(token).trim(), process.env.SUPABASE_SERVICE_ROLE_KEY!));
  if (!saved.ok) return { ok: false, error: FAILED };
  revalidatePath("/teacher");
  return { ok: true, courseName: c.courseName, students: c.students };
}

// Disconnecting deletes the sealed token with the row, so there is no Undo (it would need the token again).
export async function disconnectCanvas(): Promise<Result> {
  const r = await removeSchoolCanvas();
  if (!r.ok) return { ok: false, error: "Could not disconnect Canvas. Try again." };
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
