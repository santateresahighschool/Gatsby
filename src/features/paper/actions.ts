"use server";

// Paper In (ADR 0035). The photo goes through this server to the model and nowhere else: it is never written to
// disk, the database or a log. Nothing here logs names, rows or what the model said, because they are minors' data.

import { createClient } from "@/lib/supabase/server";
import type { Result } from "@/lib/write";
import { parseSheet, type RawRow } from "./match";

export type ReadResult = { ok: true; scanId: string; rows: RawRow[]; left: number } | { ok: false; error: string; left: number | null };
export type ConfirmResult = { ok: true; skipped: number; why: string } | { ok: false; error: string };

const MODEL = "google/gemma-4-26b-a4b-it";
const MODELS = [MODEL, "mistralai/mistral-5-nano"];
const MAX_URL = 3_000_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const JPEG = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;

const PROMPT =
  'This is a photo of a paper sign-in sheet. Read every handwritten row in order and reply with JSON only, no prose:\n{"rows":[{"name":"First Last","in":"H:MM","out":"H:MM"}]}\nCopy names exactly as written. Write times as H:MM (a dot or a trailing p/a means the same as a colon or nothing). Use null for a time that is blank or unreadable. Skip blank rows, headers and signatures.';

const USED = "30 of 30 used this month. Scans come back on the 1st.";
const WORDS: Record<string, string> = {
  not_an_admin: "Only admins can scan sheets.",
  not_a_teacher: "Only admins can scan sheets.",
  paper_quota_used: USED,
  already_confirmed: "This sheet is already credited. Undo it first to credit it again.",
  scan_not_found: "That scan is gone. Scan the sheet again.",
  scan_not_read: "That scan never finished. Scan the sheet again.",
  shift_not_found: "That shift no longer exists. Pick another.",
  no_rows: "Pick at least one student to credit.",
  batch_too_large: "That is more than 200 rows. Split the sheet.",
  batch_not_found: "Nothing to undo.",
  reason_required: "Could not undo. Try again.",
};
const words = (msg: string | undefined, fallback: string) => (msg && WORDS[msg]) ?? fallback;

const SKIP: Record<string, string> = {
  already_credited: "already credited by the kiosk",
  duplicate_row: "listed twice",
  bad_hours: "hours out of range",
  person_not_found: "no longer on the roster",
};

type Rpc = (f: string, a?: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;
async function rpc() {
  const supabase = await createClient();
  return supabase.rpc.bind(supabase) as unknown as Rpc;
}

export async function quota(): Promise<number | null> {
  try {
    const { data, error } = await (await rpc())("paper_quota");
    return error ? null : Number(data);
  } catch {
    return null;
  }
}

// Spends one scan, asks the model, and gives the scan back when nothing was read.
export async function readSheet(shiftId: string, jpegDataUrl: string): Promise<ReadResult> {
  if (typeof shiftId !== "string" || !UUID.test(shiftId)) return { ok: false, error: "Pick a shift first.", left: null };
  if (typeof jpegDataUrl !== "string" || jpegDataUrl.length >= MAX_URL || !JPEG.test(jpegDataUrl)) {
    return { ok: false, error: "That photo could not be read. Try another.", left: null };
  }
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) return { ok: false, error: "Scanning is not set up yet.", left: null };

  let call: Rpc;
  let scanId: string;
  let left: number | null = null;
  try {
    call = await rpc();
    const { data, error } = await call("paper_scan_start", { p_shift_id: shiftId });
    if (error) return { ok: false, error: words(error.message, "Could not start the scan. Try again."), left: error.message === "paper_quota_used" ? 0 : null };
    const d = data as { scan_id: string; left: number };
    scanId = d.scan_id;
    left = d.left;
  } catch {
    return { ok: false, error: "Could not start the scan. Try again.", left: null };
  }

  let rows: RawRow[] = [];
  let model = MODEL;
  try {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json", "x-title": "Gatsby" },
      body: JSON.stringify({
        model: MODEL,
        models: MODELS,
        temperature: 0,
        provider: { data_collection: "deny", zdr: true },
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: PROMPT },
              { type: "image_url", image_url: { url: jpegDataUrl } },
            ],
          },
        ],
      }),
      signal: AbortSignal.timeout(45_000),
    });
    if (res.ok) {
      const j = (await res.json()) as { model?: string; choices?: { message?: { content?: unknown } }[] };
      const content = j.choices?.[0]?.message?.content;
      rows = typeof content === "string" ? parseSheet(content) : [];
      if (typeof j.model === "string") model = j.model;
    } else {
      console.error("paper: model call failed", res.status);
    }
  } catch (e) {
    console.error("paper: model call threw", e instanceof Error ? e.name : "unknown");
  }

  const ok = rows.length > 0;
  try {
    const { data, error } = await call("paper_scan_finish", { p_scan_id: scanId, p_ok: ok, p_model: model });
    if (!error) left = Number(data);
  } catch {
    // The scan stays counted; the quota is still right, only this read is lost.
  }
  if (!ok) return { ok: false, error: "No rows could be read. Retake the photo flat and in good light.", left };
  return { ok: true, scanId, rows, left: left ?? 0 };
}

// Credits the rows the admin confirmed as one undoable batch whose id is the write's requestId.
export async function confirmSheet(batchId: string, scanId: string, rows: { personId: string; hours: number }[]): Promise<ConfirmResult> {
  if (!UUID.test(batchId) || !UUID.test(scanId) || !Array.isArray(rows) || rows.length === 0 || rows.length > 200) {
    return { ok: false, error: "Pick at least one student to credit." };
  }
  if (rows.some((r) => !UUID.test(r.personId) || !Number.isFinite(r.hours))) return { ok: false, error: "Check the hours and try again." };
  try {
    const { data, error } = await (await rpc())("paper_confirm", {
      p_batch_id: batchId,
      p_scan_id: scanId,
      p_rows: rows.map((r) => ({ person_id: r.personId, hours: r.hours })),
    });
    if (error) return { ok: false, error: words(error.message, "Could not credit. Try again.") };
    const d = (data ?? {}) as { applied?: number; skipped?: { reason?: string }[] };
    const skipped = d.skipped ?? [];
    if (!d.applied && skipped.length) {
      return { ok: false, error: `Nobody was credited: ${SKIP[skipped[0].reason ?? ""] ?? "skipped"}.` };
    }
    const why = [...new Set(skipped.map((x) => SKIP[x.reason ?? ""] ?? "skipped"))].join(", ");
    return { ok: true, skipped: skipped.length, why };
  } catch {
    return { ok: false, error: "Could not credit. Try again." };
  }
}

export async function undoSheet(batchId: string): Promise<Result> {
  if (!UUID.test(batchId)) return { ok: false, error: "Nothing to undo." };
  try {
    const { error } = await (await rpc())("undo_batch", { p_batch_id: batchId, p_reason: "Paper sheet undone" });
    if (error && error.message !== "batch_already_undone") return { ok: false, error: words(error.message, "Could not undo. Try again.") };
    return { ok: true };
  } catch {
    return { ok: false, error: "Could not undo. Try again." };
  }
}
