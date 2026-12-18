"use server";

import { getKioskCode } from "@/db";
import { doorCheckIn } from "@/db/kiosk";
import { requireTeacher } from "@/features/auth/session";
import { kioskCounts } from "./state";

export async function refreshKiosk(shiftId: string) {
  await requireTeacher();
  const [kiosk, counts] = await Promise.all([getKioskCode(shiftId), kioskCounts(shiftId)]);
  return { kiosk, ...counts };
}

// "Type your name" on a teacher-run kiosk checks the student in as the teacher, through door_check_in.
export async function checkInByName(shiftId: string, personId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  await requireTeacher();
  try {
    await doorCheckIn(shiftId, personId);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "failed" };
  }
}
