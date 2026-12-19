"use server";

import { tapCheckWord } from "@/db/check-word";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type Tapped = { ok: true; status: string } | { ok: false; error: string; left?: number };

// A student's tap on one of the four pictures. The database decides whether it was the right one.
export async function tapWord(shiftId: string, word: string): Promise<Tapped> {
  if (!UUID.test(shiftId) || !/^[a-z]{3,20}$/.test(word)) return { ok: false, error: "bad_code" };
  try {
    return await tapCheckWord(shiftId, word);
  } catch {
    return { ok: false, error: "offline" };
  }
}
