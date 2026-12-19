"use client";

// Roster import (ADR 0041, 0067, 0075): drop or paste a CSV, check the columns, see what will happen, press one button. Parsing happens in this tab;
// the database judges every row again, so the counts shown here are the counts that land. The same screen fills the Staff tab and credits past hours.

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/cn";
import { toast, write } from "@/lib/write";
import { Button } from "@/ui/button";
import { Empty, InlineError, Pending } from "@/ui/feedback";
import { ViewHeader } from "@/features/teacher/header";
import { useTeacher } from "@/features/teacher/store";
import { pullRoster } from "@/features/canvas/actions";
import type { PulledSection, PulledStudent } from "@/features/canvas/roster";
import { copy } from "@/features/teacher/setup-checklist";
import { CanvasPick, pulledSheet } from "./canvas-pull";
import { importHours, importRoster, previewRoster, undoHours, undoRoster } from "./actions";
import { labelColumns } from "./label-columns";
import { decode, unreadable } from "./roster-file";
import { RosterReview } from "./roster-review";
import { bodyOf, needs, plural, type Ready, type Sheet } from "./roster-sheet";
import { buildRows, cells, detectColumns, leftovers, looksLikeHeader, mappingOf, type Mapped, type RosterRow } from "./roster-parse";

type State = { kind: "idle" } | { kind: "canvas"; students: PulledStudent[]; sections: PulledSection[] } | { kind: "reading" } | { kind: "error"; error: string } | ({ kind: "ready" } & Ready) | { kind: "done"; added: number; hours: number };

const hoursOnly = (rows: RosterRow[]) => rows.flatMap((r) => (Number(r.hours) > 0 ? [{ email: r.email, hours: r.hours! }] : []));

// A file read with defaults: the first row is headings unless it holds an address.
// FNV-1a over the cells, four base-36 characters: enough to tell two files apart, short enough for a student to read past.
function print(all: string[][]): string {
  let h = 0x811c9dc5;
  for (const ch of all.map((r) => r.join("\t")).join("\n")) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193) >>> 0;
  return (h % 36 ** 4).toString(36).padStart(4, "0");
}

function sheetOf(all: string[][], source: string, head = looksLikeHeader(all[0], all.slice(1))): Sheet {
  return { all, head, source, fill: "", map: mappingOf(detectColumns(head ? all[0] : null, bodyOf({ all, head, map: [], source, fill: "" }).slice(0, 20))) };
}

export function ImportView({ staff = false, canvas, studentToken, typing = false }: { staff?: boolean; canvas: string | null; studentToken?: string; typing?: boolean }) {
  const router = useRouter();
  const { shifts } = useTeacher();
  const [state, setState] = useState<State>({ kind: "idle" });
  const [over, setOver] = useState(false);
  const [typed, setTyped] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const seq = useRef(0);
  const latest = useRef<Sheet | null>(null);
  // Until the first shift exists the setup list on Today still has a step to do, so that is where the roster sends you back.
  const backToSetup = !staff && shifts.length === 0;

  // Judges the rows under this mapping. The mapper stays on screen while the database answers.
  async function check(sheet: Sheet) {
    const mine = ++seq.current;
    latest.current = sheet;
    const rows = buildRows(bodyOf(sheet), sheet.map).map((r) => (staff ? { ...r, grade: "", role: "staff" as const } : r.grade || !sheet.fill ? r : { ...r, grade: sheet.fill }));
    if (needs(sheet) || !rows.length) return setState({ kind: "ready", sheet, rows, p: null });
    setState((s) => (s.kind === "ready" ? { ...s, sheet, rows } : { kind: "reading" }));
    const r = await previewRoster(rows);
    if (mine !== seq.current) return;
    setState(r.ok ? { kind: "ready", sheet, rows, p: r } : { kind: "error", error: r.error });
  }

  function read(text: string, source = "pasted list") {
    const why = unreadable(text);
    if (why) return setState({ kind: "error", error: why });
    const all = cells(text);
    if (!all.length) return setState({ kind: "error", error: "No names or emails found in that. Paste the cells or choose a CSV." });
    const sheet = sheetOf(all, source);
    void check(sheet);
    // The rules have named what they can; a model only gets a look at the columns left over.
    const head = sheet.head ? all[0] : null;
    const left = leftovers(head, bodyOf(sheet), detectColumns(head, bodyOf(sheet).slice(0, 20)));
    if (left.length) void labelColumns(left).then((labels) => labels.length && refine(sheet, labels));
  }

  // Any file may be chosen or dropped (a Mac greys out what the accept list leaves out); read() says why one cannot be used.
  function open(f: File | undefined) {
    if (!f) return;
    setState({ kind: "reading" });
    f.arrayBuffer().then((b) => read(decode(new Uint8Array(b)), f.name), () => setState({ kind: "error", error: "Could not read that file. Try another, or paste the cells here." }));
  }

  // Applies a model's labels to the file still on screen, only to columns the person has not touched and fields not yet taken.
  function refine(first: Sheet, labels: { col: number; field: Exclude<Mapped, null> }[]) {
    const cur = latest.current;
    if (!cur || cur.all !== first.all) return;
    const map = [...cur.map];
    for (const l of labels) if (map[l.col] === null && !map.includes(l.field) && !(staff && l.field === "grade")) map[l.col] = l.field;
    void check({ ...cur, map });
  }

  // The zero-typing path: the connected Canvas course's students, one section pick away from the same column check.
  async function load() {
    const r = await pullRoster().catch(() => ({ ok: false as const, error: "Could not reach the server. Try again." }));
    if (!r.ok) return setState({ kind: "error", error: r.error });
    if (!r.students.length) return setState({ kind: "error", error: "Canvas lists no active students in that course. Check the course in Settings." });
    if (r.sections.length > 1) return setState({ kind: "canvas", students: r.students, sections: r.sections });
    void check(sheetOf(pulledSheet(r.students), "Canvas", true));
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
    latest.current = null;
    setState({ kind: "idle" });
  };

  function run() {
    if (state.kind !== "ready" || !state.p) return;
    const prev = state;
    const added = state.p.new;
    const hours = hoursOnly(state.rows);
    if (!added && !hours.length) return;
    // The file's name plus a short print of its contents, so the same file twice credits once but two different pastes
    // (or next month's report under the same name) are not mistaken for a repeat.
    const reason = `Imported: ${state.sheet.source.slice(0, 100)} (${print(state.sheet.all)})`;
    const hoursBatch = crypto.randomUUID();
    let batch: string | null = null;
    void write({
      label: added ? `Imported ${plural(added, staff)}${hours.length ? " and hours" : ""}` : "Imported hours",
      key: "roster:import",
      fail: "Could not import the roster",
      apply: () => ((latest.current = null), setState({ kind: "done", added, hours: hours.length })),
      revert: () => setState(prev),
      // Both steps are safe to repeat, so a retry after a failed hours step adds nobody twice.
      commit: async (id) => {
        batch = id;
        const r = added ? await importRoster(id, prev.rows) : { ok: true as const, added: 0 };
        if (!r.ok) return r;
        const h = hours.length ? await importHours(hoursBatch, hours, reason) : null;
        router.refresh();
        if (h && !h.ok) return h;
        if (h?.ok && h.skipped > 0) toast.info(`${h.skipped} hour ${h.skipped === 1 ? "row" : "rows"} skipped: not on the roster, or already imported from this file.`);
        return { ok: true };
      },
      undoCommit: async () => {
        const h = hours.length ? await undoHours(hoursBatch) : { ok: true as const };
        const r = batch && added ? await undoRoster(batch) : { ok: true as const };
        router.refresh();
        return h.ok ? r : h;
      },
    });
  }

  return (
    <>
      <ViewHeader crumbs={[{ label: "People", href: staff ? "/teacher/students?tab=staff" : "/teacher/students" }, staff ? "Import staff" : "Import"]} />
      <input ref={file} type="file" hidden onChange={(e) => (open(e.target.files?.[0]), (e.target.value = ""))} />
      <div className="scroll-y flex flex-1 flex-col">
        {(state.kind === "idle" || state.kind === "error") && (
          <div className="flex flex-1 flex-col gap-3 p-4">
            {staff ? null : canvas ? (
              <Button variant="primary" size="md" autoFocus={!typing} onClick={pull} className="self-start max-[899px]:h-11 max-[899px]:self-stretch max-[899px]:text-[16px]">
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
                open(e.dataTransfer.files[0]);
              }}
              className={cn(
                "flex min-h-64 flex-1 items-center justify-center rounded-sheet border border-dashed border-line px-6 text-center text-[15px] text-ink-3 transition-colors hover:bg-panel focus-visible:border-accent",
                over && "border-accent bg-panel text-ink",
              )}
            >
              <span className="flex flex-col gap-2">
                <span>{staff ? "Drop a CSV or paste a staff list" : "Drop a CSV or paste from Sheets, Forms or SignUp.com"}</span>
                <span className="text-[13px]">
                  {staff
                    ? "Needs a name and an email column. Staff can sign in with their school account once they are on the list."
                    : "Needs a name and an email column. Grade and hours are used when the file has them. No list? Skip this: students who open your link are added themselves."}
                </span>
              </span>
            </button>
            <form
              onSubmit={(e) => (e.preventDefault(), typed.trim() && (read(typed), setTyped("")))}
              className="flex flex-col items-start gap-2 max-[899px]:items-stretch"
            >
              <textarea
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoFocus={typing}
                rows={3}
                aria-label="Type or paste names and emails"
                placeholder={staff ? "Name, email" : "Name, email, grade"}
                className="w-full rounded-control border border-line bg-transparent p-2 text-[13px] text-ink outline-none placeholder:text-ink-3 focus-visible:ring-2 focus-visible:ring-accent max-[899px]:text-[16px]"
              />
              <Button type="submit" variant="outline" disabled={!typed.trim()} className="max-[899px]:h-11 max-[899px]:px-4 max-[899px]:text-[16px]">
                Review
              </Button>
            </form>
            {!staff && studentToken && (
              <Button variant="outline" onClick={() => void copy(studentToken)} className="self-start max-[899px]:h-11 max-[899px]:self-stretch max-[899px]:text-[16px]">
                Copy student link
              </Button>
            )}
            {state.kind === "error" && <InlineError reason={state.error} onRetry={reset} />}
          </div>
        )}
        {state.kind === "canvas" && (
          <CanvasPick students={state.students} sections={state.sections} onBack={reset} onReview={(rows) => void check(sheetOf(pulledSheet(rows), "Canvas", true))} />
        )}
        {state.kind === "reading" && <Pending busy label="Reading" className="py-6" />}
        {state.kind === "done" && (
          <Empty
            action={backToSetup ? "Back to setup" : staff ? "Staff" : "Students"}
            onAction={() => router.push(backToSetup ? "/teacher" : staff ? "/teacher/students?tab=staff" : "/teacher/students")}
          >
            {state.added ? `Imported ${plural(state.added, staff)}${state.hours ? " and their hours" : ""}.` : "Imported their hours."}
            {backToSetup && (
              <>
                {" "}
                <Link href="/teacher/students" className="text-accent underline underline-offset-2">
                  See students
                </Link>
              </>
            )}
          </Empty>
        )}
        {state.kind === "ready" && <RosterReview r={state} staff={staff} onSheet={(sheet) => void check(sheet)} onImport={run} onClear={reset} />}
      </div>
    </>
  );
}
