"use client";

// Roster import (ADR 0041, 0067): drop or paste a CSV, check the columns, see what will happen, press one button. Parsing happens in this tab;
// the database judges every row again, so the counts shown here are the counts that land.

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/cn";
import { write } from "@/lib/write";
import { Button } from "@/ui/button";
import { Empty, InlineError, Pending } from "@/ui/feedback";
import { Switch } from "@/ui/switch";
import { ViewHeader } from "@/features/teacher/header";
import { pullRoster } from "@/features/canvas/actions";
import type { PulledSection, PulledStudent } from "@/features/canvas/roster";
import { CanvasPick, pulledSheet } from "./canvas-pull";
import { importRoster, previewRoster, undoRoster, type Preview } from "./actions";
import { RosterMapper } from "./roster-mapper";
import { buildRows, cells, detectColumns, looksLikeHeader, mappingOf, type Mapped, type RosterRow } from "./roster-parse";

const WORD: Record<string, string> = { name: "no name", email: "bad email", grade: "bad grade", duplicate: "repeated" };
const plural = (n: number) => `${n} student${n === 1 ? "" : "s"}`;
type Sheet = { all: string[][]; head: boolean; map: Mapped[] };
type Ready = { sheet: Sheet; rows: RosterRow[]; p: Preview | null };
type State = { kind: "idle" } | { kind: "canvas"; students: PulledStudent[]; sections: PulledSection[] } | { kind: "reading" } | { kind: "error"; error: string } | ({ kind: "ready" } & Ready) | { kind: "done"; added: number };

const bodyOf = (s: Sheet) => (s.head ? s.all.slice(1) : s.all);
const needs = (m: Mapped[]) => (!m.includes("email") ? "Pick the email column." : !(m.includes("name") || m.includes("first") || m.includes("last")) ? "Pick the name column." : null);

// A file read with defaults: the first row is headings unless it holds an address.
function sheetOf(all: string[][], head = looksLikeHeader(all[0])): Sheet {
  return { all, head, map: mappingOf(detectColumns(head ? all[0] : null, bodyOf({ all, head, map: [] }).slice(0, 20))) };
}

export function ImportView({ canvas }: { canvas: string | null }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "idle" });
  const [over, setOver] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const seq = useRef(0);

  // Judges the rows under this mapping. The mapper stays on screen while the database answers.
  async function check(sheet: Sheet) {
    const mine = ++seq.current;
    const rows = buildRows(bodyOf(sheet), sheet.map);
    if (needs(sheet.map) || !rows.length) return setState({ kind: "ready", sheet, rows, p: null });
    setState((s) => (s.kind === "ready" ? { ...s, sheet, rows } : { kind: "reading" }));
    const r = await previewRoster(rows);
    if (mine !== seq.current) return;
    setState(r.ok ? { kind: "ready", sheet, rows, p: r } : { kind: "error", error: r.error });
  }

  function read(text: string) {
    const all = cells(text);
    if (all.length) void check(sheetOf(all));
  }

  // The zero-typing path: the connected Canvas course's students, one section pick away from the same column check.
  async function load() {
    const r = await pullRoster().catch(() => ({ ok: false as const, error: "Could not reach the server. Try again." }));
    if (!r.ok) return setState({ kind: "error", error: r.error });
    if (!r.students.length) return setState({ kind: "error", error: "Canvas lists no active students in that course. Check the course in Settings." });
    if (r.sections.length > 1) return setState({ kind: "canvas", students: r.students, sections: r.sections });
    void check(sheetOf(pulledSheet(r.students), true));
  }
  const pull = () => (setState({ kind: "reading" }), void load());

  useEffect(() => {
    const paste = (e: ClipboardEvent) => {
      const text = e.clipboardData?.getData("text");
      if (text?.trim()) read(text);
    };
    document.addEventListener("paste", paste);
    return () => document.removeEventListener("paste", paste);
  }, []);

  const reset = () => {
    seq.current++;
    setState({ kind: "idle" });
  };

  function run() {
    if (state.kind !== "ready" || !state.p?.new) return;
    const prev = state;
    const added = state.p.new;
    let batch: string | null = null;
    void write({
      label: `Imported ${plural(added)}`,
      key: "roster:import",
      fail: "Could not import the roster",
      apply: () => setState({ kind: "done", added }),
      revert: () => setState(prev),
      commit: async (id) => {
        batch = id;
        const r = await importRoster(id, prev.rows);
        if (r.ok) router.refresh();
        return r.ok ? { ok: true } : r;
      },
      undoCommit: async () => {
        const r = batch ? await undoRoster(batch) : { ok: true as const };
        if (r.ok) router.refresh();
        return r;
      },
    });
  }

  return (
    <>
      <ViewHeader crumbs={[{ label: "Students", href: "/teacher/students" }, "Import"]} />
      <input ref={file} type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" hidden onChange={(e) => void e.target.files?.[0]?.text().then(read).finally(() => (e.target.value = ""))} />
      <div className="scroll-y flex flex-1 flex-col">
        {(state.kind === "idle" || state.kind === "error") && (
          <div className="flex flex-1 flex-col gap-3 p-4">
            {canvas ? (
              <Button variant="primary" size="md" autoFocus onClick={pull} className="self-start max-[899px]:h-11 max-[899px]:self-stretch max-[899px]:text-[16px]">
                Pull students from Canvas
              </Button>
            ) : (
              <p className="text-[13px] text-ink-3 max-[899px]:text-[15px]">
                Use Canvas? <Link href="/teacher/settings" className="text-accent underline underline-offset-2">Connect it in Settings</Link> and pull your classes here with no typing.
              </p>
            )}
            <button
              type="button"
              onClick={() => file.current?.click()}
              onDragOver={(e) => (e.preventDefault(), setOver(true))}
              onDragLeave={() => setOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setOver(false);
                void e.dataTransfer.files[0]?.text().then(read);
              }}
              className={cn(
                "flex min-h-64 flex-1 items-center justify-center rounded-sheet border border-dashed border-line px-6 text-center text-[15px] text-ink-3 transition-colors hover:bg-panel focus-visible:border-accent",
                over && "border-accent bg-panel text-ink",
              )}
            >
              <span className="flex flex-col gap-2">
                <span>Drop a CSV or paste from Sheets</span>
                <span className="text-[13px]">
                  Needs a name and an email column; grade is optional. No list? Skip this: students who open your link are added themselves.
                </span>
              </span>
            </button>
            {state.kind === "error" && <InlineError reason={state.error} onRetry={reset} />}
          </div>
        )}
        {state.kind === "canvas" && (
          <CanvasPick students={state.students} sections={state.sections} onBack={reset} onReview={(rows) => void check(sheetOf(pulledSheet(rows), true))} />
        )}
        {state.kind === "reading" && <Pending busy label="Reading" className="py-6" />}
        {state.kind === "done" && (
          <Empty action="Students" onAction={() => router.push("/teacher/students")}>
            Imported {plural(state.added)}.
          </Empty>
        )}
        {state.kind === "ready" && <Review r={state} onSheet={(sheet) => void check(sheet)} onImport={run} onClear={reset} />}
      </div>
    </>
  );
}

function Review({ r, onSheet, onImport, onClear }: { r: Ready; onSheet: (s: Sheet) => void; onImport: () => void; onClear: () => void }) {
  const { sheet, rows, p } = r;
  const pick = (col: number, f: Mapped) => onSheet({ ...sheet, map: sheet.map.map((x, c) => (c === col ? f : x === f && f !== null ? null : x)) });
  const flip = (head: boolean) => onSheet(sheetOf(sheet.all, head));
  const hint = needs(sheet.map);
  const skipped = p ? p.rejected.reduce<Record<string, number>>((n, x) => ({ ...n, [x.reason]: (n[x.reason] ?? 0) + 1 }), {}) : {};
  const stat = (n: number, label: string, note?: string) => (
    <div className="flex flex-col gap-0.5">
      <span className="num text-[28px] font-semibold leading-none text-ink">{n}</span>
      <span className="text-[13px] text-ink-3">{label}</span>
      {note && <span className="text-[12px] text-ink-3">{note}</span>}
    </div>
  );
  return (
    <div className="flex flex-col gap-6 p-4">
      <div className="flex flex-col gap-3">
        <RosterMapper head={sheet.head ? sheet.all[0] : null} body={bodyOf(sheet)} map={sheet.map} onPick={pick} />
        <label className="flex items-center gap-2 text-[13px] text-ink-2 max-[899px]:text-[15px]">
          <Switch checked={sheet.head} onChange={flip} label="First row is headings" />
          First row is headings
        </label>
      </div>
      {hint && <p role="status" className="text-[13px] text-warn max-[899px]:text-[15px]">{hint}</p>}
      {p && (
        <>
          <div className="flex flex-wrap items-start gap-x-8 gap-y-4">
            {stat(p.new, "new", rows.some((x) => !x.grade) ? "some without a grade" : undefined)}
            {stat(p.exists, "already there")}
            {stat(p.rejected.length, "skipped", Object.entries(skipped).map(([k, n]) => `${n} ${WORD[k] ?? k}`).join(", "))}
            {p.offDomain > 0 && stat(p.offDomain, "other domain")}
          </div>
          {p.rejected.length > 0 && (
            <div role="table" aria-label="Skipped rows" className="flex flex-col">
              {p.rejected.slice(0, 12).map((x) => (
                <div role="row" key={x.row} className="grid grid-cols-[48px_minmax(0,1fr)_72px] items-center gap-3 border-t border-line/60 py-1.5 text-[13px]">
                  <span className="num text-ink-3">{x.row}</span>
                  <span className="truncate text-ink-2">{rows[x.row - 1]?.email || rows[x.row - 1]?.name || "—"}</span>
                  <span className="text-warn">{WORD[x.reason] ?? x.reason}</span>
                </div>
              ))}
              {p.rejected.length > 12 && <span className="border-t border-line/60 pt-1.5 text-[13px] text-ink-3">and {p.rejected.length - 12} more</span>}
            </div>
          )}
        </>
      )}
      <div className="flex items-center gap-2 max-[899px]:flex-col-reverse max-[899px]:items-stretch">
        <Button variant="quiet" size="md" onClick={onClear} className="max-[899px]:h-11">
          Clear
        </Button>
        <Button variant="primary" size="md" onClick={onImport} disabled={!p || p.new === 0} className="max-[899px]:h-11 max-[899px]:text-[16px]">
          Import {plural(p?.new ?? 0)}
        </Button>
      </div>
    </div>
  );
}
