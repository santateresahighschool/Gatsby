"use server";

// Roster import (ADR 0041, 0075). Names, emails, grades and hours pass through here to the database and nowhere else:
// nothing is logged, cached or written to disk, because they are minors' data.

import { createClient } from "@/lib/supabase/server";
import type { Result } from "@/lib/write";
import type { RosterRow } from "./roster-parse";

export type Preview = { new: number; exists: number; offDomain: number; rejected: { row: number; reason: string }[] };
export type PreviewResult = ({ ok: true } & Preview) | { ok: false; error: string };
export type ImportResult = { ok: true; added: number } | { ok: false; error: string };

const WORDS: Record<string, string> = {
  not_an_admin: "Only admins can import a roster.",
  no_rows: "Nothing to import. Check the file has names and emails.",
  too_many_rows: "That is more than 3,000 rows. Split the file.",
  batch_id_in_use: "That import was already used. Try again.",
  batch_not_found: "Nothing to undo.",
  batch_already_undone: "Already undone.",
  reason_required: "Could not name the file. Try again.",
};
const words = (msg: string | undefined, fallback: string) => (msg && WORDS[msg]) ?? fallback;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Rpc = (f: string, a?: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;
async function rpc() {
  const supabase = await createClient();
  return supabase.rpc.bind(supabase) as unknown as Rpc;
}

export async function previewRoster(rows: RosterRow[]): Promise<PreviewResult> {
  try {
    const { data, error } = await (await rpc())("roster_import_preview", { p_rows: rows });
    if (error) return { ok: false, error: words(error.message, "Could not read the file. Try again.") };
    const d = data as { new: number; exists: number; off_domain: number; rejected: Preview["rejected"] };
    return { ok: true, new: d.new, exists: d.exists, offDomain: d.off_domain, rejected: d.rejected };
  } catch {
    return { ok: false, error: "Could not reach the server. Try again." };
  }
}

export async function importRoster(batchId: string, rows: RosterRow[]): Promise<ImportResult> {
  if (!UUID.test(batchId)) return { ok: false, error: "Could not import. Try again." };
  try {
    const { data, error } = await (await rpc())("roster_import", { p_batch: batchId, p_rows: rows });
    if (error) return { ok: false, error: words(error.message, "Could not import. Try again.") };
    return { ok: true, added: Number((data as { applied?: number }).applied ?? 0) };
  } catch {
    return { ok: false, error: "Could not import. Try again." };
  }
}

export async function undoRoster(batchId: string): Promise<Result> {
  if (!UUID.test(batchId)) return { ok: false, error: "Nothing to undo." };
  try {
    const { error } = await (await rpc())("roster_import_undo", { p_batch: batchId });
    if (error && error.message !== "batch_already_undone") return { ok: false, error: words(error.message, "Could not undo. Try again.") };
    return { ok: true };
  } catch {
    return { ok: false, error: "Could not undo. Try again." };
  }
}

export type HoursResult = { ok: true; applied: number; skipped: number } | { ok: false; error: string };

// Past hours from the same file, credited to people the roster step just added or already held. Safe to repeat: the
// batch id and the file's reason both make a second run add nothing.
export async function importHours(batchId: string, rows: { email: string; hours: string }[], reason: string): Promise<HoursResult> {
  if (!UUID.test(batchId)) return { ok: false, error: "Could not import hours. Try again." };
  try {
    const { data, error } = await (await rpc())("roster_import_hours", { p_batch: batchId, p_rows: rows, p_reason: reason });
    if (error) return { ok: false, error: words(error.message, "Could not import hours. Try again.") };
    const d = data as { applied?: number; skipped?: unknown[] };
    return { ok: true, applied: Number(d.applied ?? 0), skipped: d.skipped?.length ?? 0 };
  } catch {
    return { ok: false, error: "Could not import hours. Try again." };
  }
}

export async function undoHours(batchId: string): Promise<Result> {
  if (!UUID.test(batchId)) return { ok: false, error: "Nothing to undo." };
  try {
    const { error } = await (await rpc())("undo_batch", { p_batch_id: batchId, p_reason: "Hours import undone" });
    return error && error.message !== "batch_already_undone" ? { ok: false, error: "Could not undo the hours. Try again." } : { ok: true };
  } catch {
    return { ok: false, error: "Could not undo the hours. Try again." };
  }
}
