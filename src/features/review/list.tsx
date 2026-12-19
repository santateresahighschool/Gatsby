"use client";

import { useRef } from "react";
import type { SignupRow } from "@/db/types";
import { Button } from "@/ui/button";
import { Kbd } from "@/ui/kbd";
import { cn } from "@/lib/cn";
import { clock, dayShort, hours } from "@/lib/time";
import { credit, FlagChip } from "./review-card";
import { cleanOpen, missing, type Decision } from "./stage";
import { useMod } from "@/lib/device";

// One row per signup, the way the home page shows Review: who, when, how long, and the two marks on the right. A mark only stages
// (ADR 0059); the row then shows it with an Undo, and Confirm under the list commits them all once nothing is left open.
// On a phone the marks drop under the name as two wide buttons so a thumb never has to aim.
export function List({
  queue,
  pick,
  was,
  onHours,
  cursor,
  onCursor,
  set,
  onConfirm,
  onMarkClean,
}: {
  queue: SignupRow[];
  pick: (r: SignupRow) => Decision | undefined;
  was: (r: SignupRow) => number | undefined;
  onHours: (r: SignupRow) => void;
  cursor: string | null;
  onCursor: (id: string) => void;
  set: (r: SignupRow, to: Decision | undefined) => void;
  onConfirm: () => void;
  onMarkClean: (rows: SignupRow[]) => void;
}) {
  const mod = useMod();
  const left = queue.filter((r) => !pick(r)).length;
  const clean = cleanOpen(queue, pick);
  return (
    <div className="flex min-h-0 flex-1 flex-col max-[899px]:pb-24">
      <ul className="scroll-y flex-1 px-5 min-[900px]:px-4">
        {queue.map((r) => (
          <Row key={r.id} r={r} state={pick(r)} was={was(r)} on={cursor === r.id} onCursor={() => onCursor(r.id)} onHours={() => onHours(r)} set={(to) => set(r, to)} />
        ))}
      </ul>
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-line px-5 pt-2 pb-2 min-[900px]:flex-nowrap min-[900px]:px-4 min-[900px]:pt-3 min-[900px]:pb-4">
        {clean.length > 0 && (
          <Button variant="quiet" onClick={() => onMarkClean(clean)} className="h-11 w-full border border-line text-[15px] min-[900px]:order-2 min-[900px]:ml-auto min-[900px]:h-8 min-[900px]:w-auto min-[900px]:text-[13px]">
            Mark clean rows present ({clean.length})
          </Button>
        )}
        <span aria-live="polite" className="num text-[15px] text-ink-3 min-[900px]:text-[13px]">{left > 0 ? `${left} left` : ""}</span>
        <Button variant="primary" size="md" onClick={onConfirm} disabled={left > 0} className="min-[900px]:order-3 max-[899px]:h-11 max-[899px]:px-5 max-[899px]:text-[15px]">
          Confirm {queue.length}
          <Kbd className="border-white/30 bg-transparent text-white/80 max-[899px]:hidden">{mod}↵</Kbd>
        </Button>
      </div>
    </div>
  );
}

function Row({ r, state, was, on, onCursor, onHours, set: stage }: { r: SignupRow; state?: Decision; was?: number; on: boolean; onCursor: () => void; onHours: () => void; set: (to: Decision | undefined) => void }) {
  const li = useRef<HTMLLIElement>(null);
  // The pressed button unmounts as the row swaps between marks and Undo, so focus moves to the row's new first button.
  const set = (to: Decision | undefined) => {
    stage(to);
    requestAnimationFrame(() => li.current?.querySelector<HTMLElement>("button")?.focus());
  };
  const lost = missing(r);
  const out = !r.checkedOut ? "no check-out" : clock(r.checkedOut, true);
  const btn = "h-11 text-[15px] min-[900px]:h-8 min-[900px]:px-3 min-[900px]:text-[13px]";
  return (
    <li ref={li} data-row={r.id} onMouseDown={onCursor} className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 border-b border-line py-3 min-[900px]:grid-cols-[minmax(0,1fr)_auto_12.5rem]">
      {on && <span aria-hidden className="absolute inset-y-0 -left-3 w-0.5 bg-accent min-[900px]:-left-2" />}
      <div className="min-w-0 text-[15px] text-ink-3 min-[900px]:text-[13px]">
        <p className="flex items-center gap-2">
          <span className="truncate text-[16px] font-medium text-ink min-[900px]:text-[13px]">{r.student.name}</span>
          <FlagChip flag={r.flag} />
        </p>
        <p className="min-[900px]:truncate">
          <span className="block truncate min-[900px]:inline">
            {r.shift.title}, {dayShort(r.shift.date)}
          </span>
          <span className="max-[899px]:hidden">, </span>
          <span className="block truncate min-[900px]:inline">
            {clock(r.checkedIn ?? r.shift.start, true)} – <span className={cn(lost && "text-warn")}>{out}</span>
          </span>
        </p>
      </div>
      <div className="flex flex-col items-end gap-1 self-start min-[900px]:contents">
        <button
          type="button"
          onClick={onHours}
          disabled={state === "absent"}
          aria-label={`Hours for ${r.student.name}`}
          className="num -mx-1.5 shrink-0 rounded-control px-1.5 text-right text-[15px] text-ink-2 hover:bg-panel hover:text-ink disabled:hover:bg-transparent max-[899px]:min-h-11 min-[900px]:text-[13px]"
        >
          {was !== undefined && <span className="mr-1.5 text-ink-3 line-through">{hours(was)}</span>}
          <span className={cn(was !== undefined && "font-medium text-ink")}>{hours(credit(r))} hours</span>
        </button>
        {state && (
          <div className="flex items-center justify-end gap-1 min-[900px]:gap-2">
            <span className={cn("rounded-full px-2 py-0.5 text-[13px] font-medium min-[900px]:text-[12px]", state === "present" ? "bg-ok/12 text-ok" : "bg-bad/10 text-bad")}>
              {state === "present" ? "Present" : "Absent"}
            </span>
            <Button variant="quiet" onClick={() => set(undefined)} aria-label={`Undo ${r.student.name}`} className="-mr-2 h-11 px-2 text-[15px] text-ink-3 min-[900px]:mr-0 min-[900px]:h-8 min-[900px]:text-[13px]">
              Undo
            </Button>
          </div>
        )}
      </div>
      {!state && (
        <div className="col-span-2 flex items-center justify-end gap-2 min-[900px]:col-span-1">
          <Button variant="ink" onClick={() => set("present")} aria-label={`Present ${r.student.name}`} className={cn(btn, "flex-1 min-[600px]:w-36 min-[600px]:flex-none min-[900px]:w-auto")}>
            Present
          </Button>
          <Button variant="quiet" onClick={() => set("absent")} aria-label={`Absent ${r.student.name}`} className={cn(btn, "flex-1 bg-panel text-ink min-[600px]:w-36 min-[600px]:flex-none min-[900px]:w-auto")}>
            Absent
          </Button>
        </div>
      )}
    </li>
  );
}
