"use server";

import { rotateKioskCode, setKioskPaused } from "@/db";
import { changeKioskPin, doorCheckInName, doorTypeName, kioskPinIsSet, setKioskPin } from "@/db/kiosk";
import type { DoorName } from "@/db/types";
import { requireTeacher } from "@/features/auth/session";

// The codes the kiosk screen knows how to word. Anything else, including a raw database message, is "failed".
const KNOWN = new Set([
  "bad_pin", "wrong_pin", "locked", "no_pin", "outside_window", "shift_not_today", "already_checked_in", "not_signed_up",
  "waitlisted_cannot_attend", "person_not_found", "not_an_officer", "shift_not_found",
]);
type Refused = { ok: false; error: string };
const refused = (e: unknown): Refused => {
  const code = e instanceof Error ? e.message : typeof e === "string" ? e : "";
  return { ok: false, error: KNOWN.has(code) ? code : "failed" };
};

// "New code now": a fresh secret for the shift, so every code shown so far, a shared screenshot included, stops
// working. Tickets already scanned are untouched (ADR 0057).
export async function newCode(shiftId: string): Promise<{ ok: true } | Refused> {
  await requireTeacher();
  try {
    await rotateKioskCode(shiftId);
    return { ok: true };
  } catch (e) {
    return refused(e);
  }
}

// Stop or restart check-in for the shift. Pausing also kills every code shown so far, so nobody can scan from a photo of the screen.
export async function setCheckinPaused(shiftId: string, paused: boolean): Promise<{ ok: true } | Refused> {
  await requireTeacher();
  try {
    await setKioskPaused(shiftId, paused);
    return { ok: true };
  } catch (e) {
    return refused(e);
  }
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

// Settings, Change PIN: the old PIN must be right. Wrong tries are not throttled because any adviser may reset without it.
export async function changePin(oldPin: string, newPin: string): Promise<{ ok: true } | Refused> {
  await requireTeacher();
  try {
    await changeKioskPin(String(oldPin ?? ""), String(newPin ?? ""));
    return { ok: true };
  } catch (e) {
    return refused(e);
  }
}

// Settings, Reset PIN: any adviser of the school sets a new PIN without the old one, which locks every unlocked kiosk.
export async function resetPin(newPin: string): Promise<{ ok: true } | Refused> {
  await requireTeacher();
  try {
    await setKioskPin(String(newPin ?? ""));
    return { ok: true };
  } catch (e) {
    return refused(e);
  }
}
