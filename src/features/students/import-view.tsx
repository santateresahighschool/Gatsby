"use client";

// Roster import (ADR 0041): drop or paste a CSV, see what will happen, press one button. Parsing happens in this tab;
// the database judges every row again, so the counts shown here are the counts that land.

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/cn";
import { write } from "@/lib/write";
import { Button } from "@/ui/button";
import { Empty, InlineError, Pending } from "@/ui/feedback";
import { ViewHeader } from "@/features/teacher/header";
import { importRoster, previewRoster, undoRoster, type Preview } from "./actions";
import { parseRoster, type RosterRow } from "./roster-parse";

const WORD: Record<string, string> = { name: "name", email: "email", grade: "grade", duplicate: "twice" };
const plural = (n: number) => `${n} student${n === 1 ? "" : "s"}`;
type State = { kind: "idle" } | { kind: "reading" } | { kind: "error"; error: string } | { kind: "ready"; rows: RosterRow[]; p: Preview } | { kind: "done"; added: number };

export function ImportView() {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "idle" });
  const [over, setOver] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const seq = useRef(0);

  async function read(text: string) {
    const rows = parseRoster(text);
    if (!rows.length) return;
    const mine = ++seq.current;
    setState({ kind: "reading" });
    const r = await previewRoster(rows);
    if (mine !== seq.current) return;
    setState(r.ok ? { kind: "ready", rows, p: r } : { kind: "error", error: r.error });
  }

  useEffect(() => {
    const paste = (e: ClipboardEvent) => {
      const text = e.clipboardData?.getData("text");
      if (text?.trim()) void read(text);
    };
    document.addEventListener("paste", paste);
    return () => document.removeEventListener("paste", paste);
  }, []);

  const reset = () => {
    seq.current++;
    setState({ kind: "idle" });
  };

  function run() {
    if (state.kind !== "ready" || !state.p.new) return;
    const prev = state;
    let batch: string | null = null;
    void write({
      label: `Imported ${plural(prev.p.new)}`,
      key: "roster:import",
      fail: "Could not import the roster",
      apply: () => setState({ kind: "done", added: prev.p.new }),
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
              Drop a CSV or paste from Sheets
            </button>
            {state.kind === "error" && <InlineError reason={state.error} onRetry={reset} />}
          </div>
        )}
        {state.kind === "reading" && <Pending busy label="Reading" className="py-6" />}
        {state.kind === "done" && (
          <Empty action="Students" onAction={() => router.push("/teacher/students")}>
            Imported {plural(state.added)}.
          </Empty>
        )}
        {state.kind === "ready" && <Ready rows={state.rows} p={state.p} onImport={run} onClear={reset} />}
      </div>
    </>
  );
}

function Ready({ rows, p, onImport, onClear }: { rows: RosterRow[]; p: Preview; onImport: () => void; onClear: () => void }) {
  const stat = (n: number, label: string) => (
    <div className="flex flex-col gap-0.5">
      <span className="num text-[28px] font-semibold leading-none text-ink">{n}</span>
      <span className="text-[13px] text-ink-3">{label}</span>
    </div>
  );
  return (
    <div className="flex flex-col gap-6 p-4">
      <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
        {stat(p.new, "new")}
        {stat(p.exists, "on roster")}
        {stat(p.rejected.length, "rejected")}
        {p.offDomain > 0 && stat(p.offDomain, "other domain")}
      </div>
      {p.rejected.length > 0 && (
        <div role="table" aria-label="Rejected rows" className="flex flex-col">
          {p.rejected.slice(0, 50).map((r) => (
            <div role="row" key={r.row} className="grid grid-cols-[48px_minmax(0,1fr)_64px] items-center gap-3 border-t border-line/60 py-1.5 text-[13px]">
              <span className="num text-ink-3">{r.row}</span>
              <span className="truncate text-ink-2">{rows[r.row - 1]?.email || rows[r.row - 1]?.name || "—"}</span>
              <span className="text-warn">{WORD[r.reason] ?? r.reason}</span>
            </div>
          ))}
          {p.rejected.length > 50 && <span className="border-t border-line/60 pt-1.5 text-[13px] text-ink-3">and {p.rejected.length - 50} more</span>}
        </div>
      )}
      <div className="flex items-center gap-2 max-[899px]:flex-col-reverse max-[899px]:items-stretch">
        <Button variant="quiet" size="md" onClick={onClear} className="max-[899px]:h-11">
          Clear
        </Button>
        <Button variant="primary" size="md" onClick={onImport} disabled={p.new === 0} className="max-[899px]:h-11 max-[899px]:text-[16px]">
          Import {plural(p.new)}
        </Button>
      </div>
    </div>
  );
}
