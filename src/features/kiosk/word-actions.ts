"use server";

import { getCheckWord, getDoorCounts, type DoorCounts } from "@/db/check-word";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type WordResult = { ok: true; word: string } | { ok: false; error: string };

// The adviser's word for a shift; rotate asks for a different one.
export async function showWord(shiftId: string, rotate = false): Promise<WordResult> {
  if (!UUID.test(shiftId)) return { ok: false, error: "This shift is gone." };
  try {
    return { ok: true, word: await getCheckWord(shiftId, rotate) };
  } catch (e) {
    const m = e instanceof Error ? e.message : "";
    return { ok: false, error: m === "not_allowed" ? "You cannot run check-in for this shift." : m === "shift_cancelled" ? "This shift was cancelled." : "Could not get a word. Try again." };
  }
}

// Who is in so far, polled by the word screen; null when it cannot be read, so the screen just shows no count.
export async function wordCounts(shiftId: string): Promise<DoorCounts | null> {
  if (!UUID.test(shiftId)) return null;
  try {
    return await getDoorCounts(shiftId);
  } catch {
    return null;
  }
}
