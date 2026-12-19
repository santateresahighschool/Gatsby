"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { SignupRow } from "@/db/types";
import { Button } from "@/ui/button";
import { Glyph } from "@/ui/glyph";
import { GradeChip } from "@/ui/grade-chip";
import { Kbd } from "@/ui/kbd";
import { toast } from "@/ui/toast";
import { cn } from "@/lib/cn";
import { dayShort, hours } from "@/lib/time";
import { GroupHeader } from "@/features/teacher/group";
import { Segmented, ViewHeader } from "@/features/teacher/header";
import { useTeacher } from "@/features/teacher/store";
import { useHotkeys } from "@/features/teacher/use-hotkeys";
import { useQueryState } from "@/features/teacher/use-query-state";
import { Card, credit, FLAG, missing, type Decision } from "./review-card";

type Entry = { id: string; undo: () => void };

const MODES = [
  { id: "deck", label: "Deck" },
  { id: "grid", label: "Grid" },
];

const fallback = (r: SignupRow): Decision | undefined => (r.flag ? undefined : missing(r) ? "absent" : "present");

export function ReviewView() {
  const store = useTeacher();
  const [mode, setMode] = useQueryState("mode", "deck");
  const [history, setHistory] = useState<Entry[]>([]);
  const [choice, setChoice] = useState<Record<string, Decision>>({});

  const queue = useMemo(
    () => store.signups.filter((r) => r.attendance === "review" || r.attendance === "missing_checkout"),
    [store.signups],
  );
  const grid = mode === "grid";

  const decide = (to: Decision) => {
    const row = queue[0];
    if (!row) return;
    const entry: Entry = { id: row.id, undo: store.mark([row.id], to, true) };
    setHistory((h) => [...h, entry]);
    toast(
      `${to === "present" ? "Present" : "Absent"}: ${row.student.name}`,
      () => {
        entry.undo();
        setHistory((h) => h.filter((e) => e !== entry));
      },
      () => {
        entry.undo = store.mark([row.id], to, true);
        setHistory((h) => [...h, entry]);
      },
    );
  };

  const confirmAll = () => {
    if (!queue.length) return;
    const pick = (to: Decision) => queue.filter((r) => (choice[r.id] ?? fallback(r)) === to).map((r) => r.id);
    const yes = pick("present");
    const no = pick("absent");
    if (!yes.length && !no.length) return;
    const undos = [yes.length && store.mark(yes, "present", true), no.length && store.mark(no, "absent", true)];
    toast(`Confirmed ${yes.length + no.length} signups`, () => undos.forEach((u) => u && u()));
  };

  useHotkeys({
    ...(grid
      ? { "mod+enter": confirmAll }
      : {
          d: (e) => !e.repeat && decide("present"),
          arrowright: (e) => !e.repeat && decide("present"),
          a: (e) => !e.repeat && decide("absent"),
          n: (e) => !e.repeat && decide("absent"),
          arrowleft: (e) => !e.repeat && decide("absent"),
        }),
  });

  return (
    <>
      <ViewHeader crumbs={["Review"]} switcher={<Segmented items={MODES} value={grid ? "grid" : "deck"} onChange={setMode} />} />
      {grid ? (
        <Grid queue={queue} choice={choice} setChoice={setChoice} shifts={store.shifts.map((s) => s.id)} onConfirm={confirmAll} />
      ) : (
        <Deck queue={queue} done={history.length} onDecide={decide} />
      )}
    </>
  );
}

function Caught() {
  const router = useRouter();
  return (
    <div className="m-auto flex flex-col items-center gap-3 text-[13px] text-ink-3 max-[899px]:text-[15px]">
      <p>All caught up.</p>
      <Button variant="outline" onClick={() => router.push("/teacher")} className="max-[899px]:h-11 max-[899px]:px-4">
        Today
      </Button>
    </div>
  );
}

function Deck({ queue, done, onDecide }: { queue: SignupRow[]; done: number; onDecide: (to: Decision) => void }) {
  const row = queue[0];
  if (!row) return <div className="flex flex-1"><Caught /></div>;
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 overflow-hidden px-4 max-[899px]:gap-6 max-[899px]:px-5 max-[899px]:pb-12">
      <span className="num text-[13px] text-ink-3 max-[899px]:text-[15px]">
        {done + 1} of {done + queue.length}
      </span>
      <div className="relative w-full max-w-[420px]">
        {queue.length > 1 && (
          <div
            aria-hidden
            className="absolute inset-0 rounded-sheet bg-bg opacity-60 shadow-[0_4px_16px_oklch(0_0_0/0.05)]"
            style={{ transform: "translateY(10px) scale(0.96)" }}
          />
        )}
        <Card key={row.id} row={row} onDecide={onDecide} />
      </div>
      <div aria-hidden className="flex w-full max-w-[420px] justify-between px-1 text-[15px] text-ink-3 min-[900px]:hidden">
        <span className="flex items-center gap-1.5">
          <ArrowLeft size={20} strokeWidth={1.5} /> Absent
        </span>
        <span className="flex items-center gap-1.5">
          Present <ArrowRight size={20} strokeWidth={1.5} />
        </span>
      </div>
      <div className="hidden max-[899px]:contents">
        <Button variant="outline" className="sr-only" onClick={() => onDecide("absent")}>Absent</Button>
        <Button variant="primary" className="sr-only" onClick={() => onDecide("present")}>Present</Button>
      </div>
      <div className="flex items-center gap-2 max-[899px]:hidden">
        <Button variant="outline" size="md" onClick={() => onDecide("absent")}>
          Absent <Kbd className="max-[899px]:hidden">A</Kbd>
        </Button>
        <Button variant="primary" size="md" onClick={() => onDecide("present")}>
          Present <Kbd className="border-white/30 bg-transparent text-white/80 max-[899px]:hidden">D</Kbd>
        </Button>
      </div>
    </div>
  );
}

function Grid({
  queue,
  choice,
  setChoice,
  shifts,
  onConfirm,
}: {
  queue: SignupRow[];
  choice: Record<string, Decision>;
  setChoice: React.Dispatch<React.SetStateAction<Record<string, Decision>>>;
  shifts: string[];
  onConfirm: () => void;
}) {
  const [shut, setShut] = useState<Record<string, boolean>>({});
  const decided = queue.filter((r) => choice[r.id] ?? fallback(r)).length;
  const groups = shifts
    .map((id) => ({ id, rows: queue.filter((r) => r.shiftId === id) }))
    .filter((g) => g.rows.length > 0);

  if (!queue.length) return <div className="flex flex-1"><Caught /></div>;

  return (
    <>
      <div className="scroll-y flex-1 pb-20">
        {groups.map((g) => {
          const s = g.rows[0].shift;
          return (
            <section key={g.id}>
              <GroupHeader
                label={s.title}
                meta={dayShort(s.date)}
                count={String(g.rows.length)}
                open={!shut[g.id]}
                onToggle={() => setShut((p) => ({ ...p, [g.id]: !p[g.id] }))}
              />
              {!shut[g.id] && (
                <div className="flex flex-wrap gap-2 p-4">
                  {g.rows.map((r) => {
                    const state = choice[r.id] ?? fallback(r);
                    return (
                      <button
                        key={r.id}
                        title={r.flag ? `${FLAG[r.flag]}: pick present or absent` : undefined}
                        onClick={() => setChoice((c) => ({ ...c, [r.id]: state === "present" ? "absent" : "present" }))}
                        className="inline-flex h-8 max-[899px]:h-11 items-center gap-2 rounded-control border border-line px-2.5 text-[13px] transition-colors hover:bg-panel"
                      >
                        <Glyph state={state === "present" ? "done" : state === "absent" ? "absent" : "open"} />
                        <span className={cn("font-medium", r.flag && "text-warn")}>{r.student.name}</span>
                        <GradeChip grade={r.student.grade} />
                        <span className={cn("num", r.flag ? "text-warn" : "text-ink-3")}>{missing(r) ? "—" : hours(credit(r))}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2">
        <Button variant="primary" size="md" onClick={onConfirm} disabled={!decided}>
          Confirm {decided} <Kbd className="border-white/30 bg-transparent text-white/80 max-[899px]:hidden">⌘↵</Kbd>
        </Button>
      </div>
    </>
  );
}
