"use client";

import { useMemo, useRef, useState } from "react";
import type { SignupRow } from "@/db/types";
import { Button } from "@/ui/button";
import { Glyph } from "@/ui/glyph";
import { Kbd } from "@/ui/kbd";
import { toast } from "@/ui/toast";
import { cn } from "@/lib/cn";
import { clock, dayShort, duration, hours } from "@/lib/time";
import { GroupHeader } from "@/features/teacher/group";
import { Segmented, ViewHeader } from "@/features/teacher/header";
import { useTeacher } from "@/features/teacher/store";
import { useHotkeys } from "@/features/teacher/use-hotkeys";
import { useQueryState } from "@/features/teacher/use-query-state";

type Decision = "present" | "absent";
type Entry = { id: string; undo: () => void };

const COMMIT = 110;
const MODES = [
  { id: "deck", label: "Deck" },
  { id: "grid", label: "Grid" },
];

const credit = (r: SignupRow) => r.credit ?? duration(r.shift.start, r.shift.end);
const missing = (r: SignupRow) => r.attendance === "missing_checkout";
const fallback = (r: SignupRow): Decision | undefined => (r.flag ? undefined : missing(r) ? "absent" : "present");
const FLAG = { auto_closed: "Auto-closed", poster: "Poster code" } as const;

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
    const undo = store.mark([row.id], to, true);
    const entry: Entry = { id: row.id, undo };
    setHistory((h) => [...h, entry]);
    toast(`${to === "present" ? "Present" : "Absent"}: ${row.student.name}`, () => {
      undo();
      setHistory((h) => h.filter((e) => e !== entry));
    });
  };

  const undoLast = () => {
    const last = history[history.length - 1];
    if (!last) return;
    last.undo();
    setHistory((h) => h.slice(0, -1));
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
    z: undoLast,
    "mod+z": (e) => {
      e.preventDefault();
      undoLast();
    },
    ...(grid
      ? { "mod+enter": confirmAll }
      : {
          a: () => decide("present"),
          arrowright: () => decide("present"),
          n: () => decide("absent"),
          arrowleft: () => decide("absent"),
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
  return <p className="m-auto text-[13px] text-ink-3">All caught up.</p>;
}

function Deck({ queue, done, onDecide }: { queue: SignupRow[]; done: number; onDecide: (to: Decision) => void }) {
  const row = queue[0];
  if (!row) return <div className="flex flex-1"><Caught /></div>;
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 overflow-hidden px-4 max-[899px]:justify-start max-[899px]:pt-6">
      <span className="num text-[13px] text-ink-3">
        {done + 1} of {done + queue.length}
      </span>
      <div className="relative w-full max-w-[420px]">
        {queue.length > 1 && (
          <div
            aria-hidden
            className="absolute inset-0 rounded-sheet border border-line bg-bg opacity-60"
            style={{ transform: "translateY(10px) scale(0.97)" }}
          />
        )}
        <Card key={row.id} row={row} onDecide={onDecide} />
      </div>
      <div className="flex w-full max-w-[420px] items-center gap-2 max-[899px]:mt-auto max-[899px]:pb-4 min-[900px]:w-auto">
        <Button variant="outline" size="md" className="max-[899px]:h-16 max-[899px]:flex-1 max-[899px]:text-[17px]" onClick={() => onDecide("absent")}>
          Absent <Kbd>N</Kbd>
        </Button>
        <Button variant="primary" size="md" className="max-[899px]:h-16 max-[899px]:flex-1 max-[899px]:text-[17px]" onClick={() => onDecide("present")}>
          Present <Kbd className="border-white/30 bg-transparent text-white/80">A</Kbd>
        </Button>
      </div>
    </div>
  );
}

function Card({ row, onDecide }: { row: SignupRow; onDecide: (to: Decision) => void }) {
  const card = useRef<HTMLDivElement>(null);
  const yes = useRef<HTMLDivElement>(null);
  const no = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; dx: number } | null>(null);
  const busy = useRef(false);
  const lost = missing(row);

  const paint = (dx: number) => {
    const c = card.current;
    if (!c) return;
    c.style.transform = dx ? `translateX(${dx}px) rotate(${dx / 24}deg)` : "";
    const a = Math.min(1, Math.abs(dx) / COMMIT);
    if (yes.current) yes.current.style.opacity = String(dx > 0 ? a : 0);
    if (no.current) no.current.style.opacity = String(dx < 0 ? a : 0);
  };

  const onDown = (e: React.PointerEvent) => {
    if (busy.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    if (card.current) card.current.style.transition = "none";
    drag.current = { x: e.clientX, dx: 0 };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    d.dx = e.clientX - d.x;
    paint(d.dx);
  };
  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    const c = card.current;
    if (!d || !c) return;
    if (Math.abs(d.dx) > COMMIT) {
      busy.current = true;
      const dir = d.dx > 0 ? 1 : -1;
      c.style.transition = "transform 180ms var(--ease)";
      c.style.transform = `translateX(${dir * (window.innerWidth + 200)}px) rotate(${dir * 20}deg)`;
      window.setTimeout(() => onDecide(dir > 0 ? "present" : "absent"), 180);
    } else {
      c.style.transition = "transform 160ms var(--ease)";
      paint(0);
    }
  };

  return (
    <div
      ref={card}
      data-no-swipe
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      className="relative flex cursor-grab touch-pan-y flex-col gap-6 rounded-sheet border border-line bg-bg p-6 shadow-[0_8px_24px_oklch(0_0_0/0.06)] select-none active:cursor-grabbing"
    >
      <div
        ref={yes}
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-sheet p-4 text-[13px] font-medium text-ok opacity-0"
        style={{ background: "color-mix(in oklch, var(--ok) 14%, transparent)" }}
      >
        Present
      </div>
      <div
        ref={no}
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-sheet p-4 text-right text-[13px] font-medium text-bad opacity-0"
        style={{ background: "color-mix(in oklch, var(--bad) 14%, transparent)" }}
      >
        Absent
      </div>
      <div className="flex flex-col gap-1">
        <div className="flex items-baseline gap-2">
          <h2 className="display text-[22px] leading-7">{row.student.name}</h2>
          <span className="text-[13px] text-ink-3">{row.student.grade}th</span>
        </div>
        <p className="text-[13px] text-ink-2">
          {row.shift.title} <span className="text-ink-3">{dayShort(row.shift.date)}</span>
        </p>
      </div>
      <dl className="flex flex-col gap-2 text-[13px]">
        <div className="flex justify-between">
          <dt className="text-ink-3">In</dt>
          <dd className="num">{clock(row.checkedIn ?? row.shift.start, true)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-ink-3">Out</dt>
          <dd className={cn("num", row.flag ? "text-warn" : lost && "text-ink-3")}>
            {row.flag ? FLAG[row.flag] : lost || !row.checkedOut ? "No check-out" : clock(row.checkedOut, true)}
          </dd>
        </div>
        <div className="flex items-baseline justify-between pt-2">
          <dt className="text-ink-3">Hours to credit</dt>
          <dd className="num text-[28px] leading-8 font-semibold">{lost ? "—" : hours(credit(row))}</dd>
        </div>
      </dl>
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
                        className="inline-flex h-8 max-[899px]:h-11 items-center gap-2 rounded-control border border-line px-2.5 text-[13px] transition-colors duration-150 hover:bg-panel"
                      >
                        <Glyph state={state === "present" ? "done" : state === "absent" ? "absent" : "open"} />
                        <span className={cn("font-medium", r.flag && "text-warn")}>{r.student.name}</span>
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
          Confirm {decided} <Kbd className="border-white/30 bg-transparent text-white/80">⌘↵</Kbd>
        </Button>
      </div>
    </>
  );
}
