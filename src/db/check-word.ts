// Check-in without the QR: the adviser's picture word for a shift and a student's tap on it (onb3 ask D).
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

const rpc = async <T>(fn: string, args: Record<string, unknown>): Promise<T> => {
  const { data, error } = await ((await createClient()) as unknown as SupabaseClient).rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
};

export const getCheckWord = (shiftId: string, rotate: boolean) => rpc<string>("shift_check_word", { p_shift_id: shiftId, p_rotate: rotate });
export const getCheckChoices = (shiftId: string) => rpc<string[]>("check_in_choices", { p_shift_id: shiftId });
export const tapCheckWord = (shiftId: string, word: string) => rpc<{ ok: true; status: string } | { ok: false; error: string; left?: number }>("check_in_word", { p_shift_id: shiftId, p_word: word });
export type DoorCounts = { here: number; out: number; expected: number; recent: string[] };
export const getDoorCounts = (shiftId: string) => rpc<DoorCounts>("word_door_counts", { p_shift_id: shiftId });
