"use server";

import { setStudentName } from "@/db/people";
import { UUID, say } from "@/features/signups/words";

export async function setName(studentId: string, name: string): Promise<{ ok: true; name: string } | { ok: false; error: string }> {
  if (!UUID.test(studentId) || typeof name !== "string") return { ok: false, error: "Type a name." };
  try {
    return { ok: true, name: await setStudentName(studentId, name) };
  } catch (e) {
    return { ok: false, error: say(e) };
  }
}
