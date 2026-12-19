"use server";

import { setStudentGrade } from "@/db/people";
import { UUID, say } from "@/features/signups/words";

export async function setGrade(studentId: string, grade: number): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!UUID.test(studentId) || !Number.isInteger(grade)) return { ok: false, error: "Pick a grade." };
  try {
    await setStudentGrade(studentId, grade);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: say(e) };
  }
}
