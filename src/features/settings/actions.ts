"use server";

import { revalidatePath } from "next/cache";
import { updateSchoolProfile } from "@/db/schools";
import { profileError } from "@/features/schools/copy";
import { createClient } from "@/lib/supabase/server";
import type { Result } from "@/lib/write";
import { settingById, type Json } from "./registry";

export type UpdateResult = { ok: true; old: Json } | { ok: false; error: string };

const WORDS: Record<string, string> = {
  not_a_teacher: "Only teachers can change settings.",
  unknown_setting: "That setting no longer exists.",
  bad_value: "That value is not allowed.",
  out_of_range: "That number is out of range.",
};

// Writes one setting through update_school_setting and returns the old value, so the client can undo with one more call.
export async function updateSetting(key: string, value: Json): Promise<UpdateResult> {
  if (!settingById(key)) return { ok: false, error: WORDS.unknown_setting };
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("update_school_setting", { p_key: key, p_value: value as never });
    if (error) return { ok: false, error: WORDS[error.message] ?? "Could not save. Try again." };
    return { ok: true, old: (data ?? null) as Json };
  } catch {
    return { ok: false, error: "Could not save. Try again." };
  }
}

// Renames the school and sets its zone (ADR 0054). Undo is the same action with the old values.
export async function saveSchoolProfile(name: string, timezone: string): Promise<Result> {
  const r = await updateSchoolProfile(String(name ?? ""), String(timezone ?? ""));
  if (!r.ok) return { ok: false, error: profileError(r.code) };
  // The name and zone ride in every teacher page's layout payload.
  revalidatePath("/teacher", "layout");
  return { ok: true };
}
