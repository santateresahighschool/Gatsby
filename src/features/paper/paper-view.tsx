"use client";

// Paper In (ADR 0035): photograph a paper sign-in sheet, check what was read, credit it as one undoable batch.
// The photo lives only in this tab's memory as an object URL and a data URL sent once to the server action.

import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { useSchoolClock } from "@/lib/school-clock";
import { dayShort, range } from "@/lib/time";
import { toast, write } from "@/lib/write";
import { Button } from "@/ui/button";
import { Empty, InlineError, Pending } from "@/ui/feedback";
import { ViewHeader } from "@/features/teacher/header";
import { useTeacher } from "@/features/teacher/store";
import { Camera } from "./camera";
import { confirmSheet, readSheet, undoSheet } from "./actions";
import { draftRows, type Confidence } from "./match";

const MAX_EDGE = 1600;
const QUOTA = 30;

type Row = { line: number; written: string; personId: string | null; confidence: Confidence; picked: boolean; hours: number; include: boolean };
type Phase = { kind: "idle" } | { kind: "reading" } | { kind: "error"; error: string } | { kind: "draft"; scanId: string };

// Long edge at most 1600px, JPEG 0.8: small enough for the action, sharp enough for handwriting.
async function shrink(file: Blob): Promise<string> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const k = Math.min(1, MAX_EDGE / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c.toDataURL("image/jpeg", 0.8);
}

const plural = (n: number) => `${n} student${n === 1 ? "" : "s"}`;

export function PaperView({ initialLeft }: { initialLeft: number | null }) {
  const { shifts, signups, students, openCreate } = useTeacher();
  const clock = useSchoolClock();
  const past = useMemo(
    () => {
      const now = clock.now();
      return shifts
        .filter((s) => s.date < now.date || (s.date === now.date && s.start <= now.time))
        .sort((a, b) => (b.date + b.start).localeCompare(a.date + a.start))
        .slice(0, 100);
    },
    [shifts, clock],
  );
  const roster = useMemo(() => [...students].sort((a, b) => a.name.localeCompare(b.name)), [students]);

  const [shiftId, setShiftId] = useState(past[0]?.id ?? "");
  const [left, setLeft] = useState(initialLeft);
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [photo, setPhoto] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [credited, setCredited] = useState<ReadonlySet<string>>(new Set()); // scans credited and not undone
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => () => void (photo && URL.revokeObjectURL(photo)), [photo]);

  const shift = past.find((s) => s.id === shiftId);
  const done = phase.kind === "draft" && credited.has(phase.scanId);
  const out = left === 0;
  const chosen = rows.filter((r) => r.include && r.personId && r.hours > 0);

  function reset() {
    setPhoto(null);
    setRows([]);
    setPhase({ kind: "idle" });
  }

  async function scan(f: Blob | undefined) {
    if (!f || !shift) return;
    reset();
    setPhoto(URL.createObjectURL(f));
    setPhase({ kind: "reading" });
    let url: string;
    try {
      url = await shrink(f);
    } catch {
      setPhase({ kind: "error", error: "That photo could not be opened. Try another." });
      return;
    }
    const r = await readSheet(shift.id, url).catch(() => ({ ok: false as const, error: "Could not reach the server. Try again.", left: null }));
    if (r.left !== null) setLeft(r.left);
    if (!r.ok) {
      setPhase({ kind: "error", error: r.error });
      return;
    }
    const signed = new Set(signups.filter((g) => g.shiftId === shift.id && g.slot === "confirmed").map((g) => g.studentId));
    const drafts = draftRows(r.rows, roster, shift, signed);
    setRows(drafts.map((d) => ({ line: d.line, written: d.written, personId: d.personId, confidence: d.confidence, picked: false, hours: d.hours, include: !!d.personId })));
    setPhase({ kind: "draft", scanId: r.scanId });
  }

  function edit(line: number, patch: Partial<Row>) {
    setRows((rs) => rs.map((r) => (r.line === line ? { ...r, ...patch } : r)));
  }

  function credit() {
    if (phase.kind !== "draft" || !chosen.length || done) return;
    const scanId = phase.scanId;
    const payload = chosen.map((r) => ({ personId: r.personId!, hours: r.hours }));
    let batch: string | null = null;
    const label = `Credited ${plural(payload.length)}`;
    void write({
      label,
      key: `paper:${scanId}`,
      fail: `Could not credit ${plural(payload.length)}`,
      // Keyed by scan, so undoing a sheet after "Scan another" unlocks that sheet and never the one on screen.
      apply: () => setCredited((c) => new Set(c).add(scanId)),
      revert: () => setCredited((c) => new Set([...c].filter((x) => x !== scanId))),
      commit: async (id) => {
        batch = id;
        const r = await confirmSheet(id, scanId, payload);
        if (!r.ok) return r;
        if (r.skipped > 0) toast.info(`${r.skipped} skipped: ${r.why}.`);
        return { ok: true };
      },
      undoCommit: async () => (batch ? undoSheet(batch) : { ok: true }),
    });
  }

  const quota = left === null ? null : `${left} of ${QUOTA} left this month`;
  const busy = phase.kind === "reading";

  return (
    <>
      <ViewHeader
        crumbs={["Paper"]}
        filters={
          past.length > 0 && (
            <select
              value={shiftId}
              onChange={(e) => setShiftId(e.target.value)}
              disabled={phase.kind !== "idle" && phase.kind !== "error"}
              aria-label="Shift"
              className="h-7 max-w-[22rem] rounded-control border border-line bg-bg px-2 text-[13px] text-ink outline-none focus:border-accent disabled:opacity-60 max-[899px]:h-11 max-[899px]:w-full max-[899px]:max-w-none max-[899px]:text-[16px]"
            >
              {past.map((s) => (
                <option key={s.id} value={s.id}>
                  {dayShort(s.date)} · {s.title} · {range(s.start, s.end)}
                </option>
              ))}
            </select>
          )
        }
      />
      <input ref={file} type="file" accept="image/*" capture="environment" hidden onChange={(e) => void scan(e.target.files?.[0]).finally(() => (e.target.value = ""))} />

      <div className="scroll-y flex flex-1 flex-col">
        {past.length === 0 ? (
          <Empty action="New shift" k="C" onAction={() => openCreate()}>No shift has started yet.</Empty>
        ) : !photo ? (
          out ? (
            <Empty>30 of 30 used this month. Scans come back on the 1st.</Empty>
          ) : (
            <Camera note={quota ?? "Scan a paper sign-in sheet."} onCapture={(f) => void scan(f)} onUpload={() => file.current?.click()} onFile={(f) => void scan(f)} />
          )
        ) : (
          <div className="flex flex-1 gap-6 p-4 max-[899px]:flex-col">
            {/* eslint-disable-next-line @next/next/no-img-element -- a local object URL, never uploaded */}
            <img src={photo} alt="Sign-in sheet" className="max-h-[70vh] w-[min(360px,40%)] shrink-0 self-start rounded-control border border-line object-contain max-[899px]:w-full max-[899px]:max-h-[40vh]" />
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              {busy && <Pending busy label="Reading" className="py-6" />}
              {phase.kind === "error" && <InlineError reason={phase.error} onRetry={out ? undefined : reset} />}
              {phase.kind === "draft" && (
                <>
                  <div role="table" aria-label="Rows read from the sheet" className="flex flex-col">
                    {rows.map((r) => (
                      <RowView key={r.line} r={r} roster={roster} locked={done} onEdit={(p) => edit(r.line, p)} />
                    ))}
                  </div>
                  <div className="flex items-center justify-between gap-3 pt-1 max-[899px]:flex-col-reverse max-[899px]:items-stretch">
                    <span className="num text-[12px] text-ink-3">{quota}</span>
                    <div className="flex items-center gap-2 max-[899px]:flex-col max-[899px]:items-stretch">
                      <Button variant="quiet" size="md" onClick={reset} disabled={out} className="max-[899px]:h-11">
                        Scan another
                      </Button>
                      {!done && (
                        <Button variant="primary" size="md" onClick={credit} disabled={!chosen.length} className="max-[899px]:h-11 max-[899px]:text-[16px]">
                          Credit {plural(chosen.length)}
                        </Button>
                      )}
                      {done && <span className="text-[13px] text-ok max-[899px]:text-center">Credited {plural(chosen.length)}</span>}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
}

const STATUS: Record<"sure" | "guess" | "none", { dot?: string; word: string }> = {
  sure: { dot: "bg-ok", word: "Matched" },
  guess: { dot: "bg-warn", word: "Check" },
  none: { word: "Pick" },
};

const field = "h-8 w-full rounded-control border border-line bg-bg px-2 text-[13px] text-ink outline-none focus:border-accent disabled:opacity-60 max-[899px]:h-11 max-[899px]:text-[16px]";

function RowView({ r, roster, locked, onEdit }: { r: Row; roster: { id: string; name: string }[]; locked: boolean; onEdit: (p: Partial<Row>) => void }) {
  const status = STATUS[!r.personId ? "none" : r.picked ? "sure" : r.confidence];
  return (
    <div
      role="row"
      className={cn(
        "grid items-center gap-x-3 gap-y-2 border-t border-line/60 py-1.5 [grid-template-areas:'c_w_s_st_h'] grid-cols-[20px_minmax(0,1fr)_minmax(0,1.4fr)_72px_76px]",
        "max-[899px]:[grid-template-areas:'c_w_st'_'c_s_h'] max-[899px]:grid-cols-[28px_minmax(0,1fr)_88px] max-[899px]:py-3",
        !r.include && "opacity-60",
      )}
    >
      <input
        type="checkbox"
        checked={r.include}
        disabled={locked || !r.personId}
        onChange={(e) => onEdit({ include: e.target.checked })}
        aria-label={`Credit ${r.written || `row ${r.line}`}`}
        className="[grid-area:c] size-4 accent-[var(--accent)] max-[899px]:size-5"
      />
      <span className="[grid-area:w] truncate text-ink-3">{r.written || "—"}</span>
      <select
        value={r.personId ?? ""}
        disabled={locked}
        onChange={(e) => onEdit({ personId: e.target.value || null, picked: true, include: !!e.target.value })}
        aria-label={`Student for ${r.written || `row ${r.line}`}`}
        className={cn(field, "[grid-area:s]")}
      >
        <option value="">Pick a student</option>
        {roster.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      <span className="[grid-area:st] flex items-center gap-1.5 text-[12px] text-ink-2 max-[899px]:justify-end max-[899px]:text-[14px]">
        {status.dot && <span aria-hidden className={cn("size-1.5 rounded-full", status.dot)} />}
        {status.word}
      </span>
      <input
        type="number"
        inputMode="decimal"
        step={0.25}
        min={0.25}
        max={12}
        value={r.hours}
        disabled={locked}
        onChange={(e) => onEdit({ hours: Number(e.target.value) })}
        aria-label={`Hours for ${r.written || `row ${r.line}`}`}
        className={cn(field, "num [grid-area:h] text-right")}
      />
    </div>
  );
}
