"use server";

import { getKioskCode } from "@/db";
import { doorCheckInName, doorTypeName, kioskPinIsSet, setKioskPin } from "@/db/kiosk";
import type { DoorName } from "@/db/types";
import { requireTeacher } from "@/features/auth/session";
import { kioskCounts } from "./state";

// The codes the kiosk screen knows how to word. Anything else, including a raw database message, is "failed".
const KNOWN = new Set([
  "bad_pin", "locked", "no_pin", "outside_window", "shift_not_today", "already_checked_in", "not_signed_up",
  "waitlisted_cannot_attend", "person_not_found", "not_an_officer", "shift_not_found",
]);
type Refused = { ok: false; error: string };
const refused = (e: unknown): Refused => {
  const code = e instanceof Error ? e.message : typeof e === "string" ? e : "";
  return { ok: false, error: KNOWN.has(code) ? code : "failed" };
};

export async function refreshKiosk(shiftId: string) {
  await requireTeacher();
  const [kiosk, counts] = await Promise.all([getKioskCode(shiftId), kioskCounts(shiftId)]);
  return { kiosk, ...counts };
}

// The typed-name fallback on a teacher-run kiosk: the school's kiosk PIN unlocks it, then names come back only as
// they are typed (two letters, five rows, "First L."). An empty query just checks the PIN.
export async function findNames(shiftId: string, pin: string, query: string): Promise<{ ok: true; names: DoorName[] } | Refused> {
  await requireTeacher();
  try {
    const r = await doorTypeName(shiftId, pin, query);
    return r.ok ? { ok: true, names: r.results } : refused(r.error);
  } catch (e) {
    return refused(e);
  }
}

export async function checkInByName(shiftId: string, pin: string, personId: string): Promise<{ ok: true } | Refused> {
  await requireTeacher();
  try {
    const r = await doorCheckInName(shiftId, pin, personId);
    return r.ok ? r : refused(r.error);
  } catch (e) {
    return refused(e);
  }
}

// A school with no kiosk PIN yet sets one the first time a teacher opens the kiosk.
export async function setPin(pin: string): Promise<{ ok: true } | Refused> {
  await requireTeacher();
  try {
    // Only the first PIN is set here; changing one would let anyone at the screen replace it.
    if (await kioskPinIsSet()) return { ok: false, error: "failed" };
    await setKioskPin(pin);
    return { ok: true };
  } catch (e) {
    return refused(e);
  }
}
