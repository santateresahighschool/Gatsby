"use client";

import { Tick } from "@/ui/tick";
import type { ShiftWithCounts, SignupRow } from "@/db/types";
import { Glyph } from "@/ui/glyph";
import { toast } from "@/ui/toast";
import { cn } from "@/lib/cn";
import { useSchoolClock } from "@/lib/school-clock";
import { clock, dayShort, hours, range } from "@/lib/time";
import { GroupHeader } from "@/features/teacher/group";
import { GradeChip } from "@/ui/grade-chip";
import { statusOf } from "./status";

export type Cols = { grade: boolean; io: boolean; hours: boolean };
export type Group = { shift: ShiftWithCounts; rows: SignupRow[] };

export type RowProps = {
  current: string | null;
  selected: Set<string>;
  onPick: (id: string) => void;
  onCheck: (id: string, shift: boolean) => void;
};

export function Checkbox({ on, onClick, visible }: { on: boolean; onClick: (e: React.MouseEvent) => void; visible: boolean }) {
  return (
    <button
      role="checkbox"
      aria-checked={on}
      aria-label="Select"
      onClick={onClick}
      className={cn(
        "relative grid size-4 place-items-center rounded-[4px] border transition-opacity after:absolute after:-inset-3.5 after:content-[''] max-[899px]:size-5",
        on ? "border-accent bg-accent text-white" : "border-[oklch(0.82_0.006_85)] bg-bg",
        !on && !visible && "opacity-0 group-hover/row:opacity-100 max-[899px]:opacity-100",
      )}
    >
      {on && <Tick size={11} />}
    </button>
  );
}

const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

// A check-in 5 or more minutes after the shift began reads as "+14 min" in amber, the raw time on hover.
function Arrival({ at, start }: { at: string; start: string }) {
  const late = mins(at) - mins(start);
  return late >= 5 ? (
    <span title={clock(at)} className="text-warn">
      +{late} min
    </span>
  ) : (
    <>{clock(at)}</>
  );
}

function template(c: Cols) {
  return ["28px", "minmax(160px,1fr)", c.grade && "56px", c.io && "132px", "132px", c.hours && "64px"].filter(Boolean).join(" ");
}

export function SignupTable({
  groups,
  cols,
  shut,
  onToggle,
  onAdd,
  onRest,
  ...row
}: RowProps & {
  groups: Group[];
  cols: Cols;
  shut: Record<string, boolean>;
  onToggle: (id: string) => void;
  onAdd: (s: ShiftWithCounts) => void;
  onRest: (ids: string[]) => void;
}) {
  const grid = template(cols);
  const sc = useSchoolClock();
  return (
    <div>
      <div style={{ "--cols": grid } as React.CSSProperties} className="sticky top-0 z-20 grid h-7 items-center gap-3 border-b border-line bg-bg px-4 text-[12px] text-ink-3 min-[900px]:[grid-template-columns:var(--cols)] max-[899px]:hidden">
        <span />
        <span>Name</span>
        {cols.grade && <span>Grade</span>}
        {cols.io && <span>In / out</span>}
        <span>Status</span>
        {cols.hours && <span className="text-right">Hours</span>}
      </div>
      {groups.map(({ shift, rows }) => {
        const state = sc.isLive(shift.date, shift.start, shift.end) ? "live" : sc.isPast(shift.date, shift.end) ? "done" : shift.filled >= shift.capacity ? "full" : shift.filled > 0 ? "filling" : "open";
        return (
          <section key={shift.id}>
            <GroupHeader
              glyph={state}
              label={shift.title}
              meta={`${dayShort(shift.date)}  ${range(shift.start, shift.end)}`}
              count={`${shift.filled}/${shift.capacity}`}
              open={!shut[shift.id]}
              onToggle={() => onToggle(shift.id)}
              onAdd={() => onAdd(shift)}
              addLabel={`New shift like ${shift.title}`}
              onCopy={() => copyNames(rows.map((r) => r.student.name))}
              sticky
            />
            {!shut[shift.id] && state === "done" && <Rest rows={rows} onRest={onRest} />}
            {!shut[shift.id] && rows.map((r) => <Row key={r.id} r={r} grid={grid} cols={cols} {...row} />)}
          </section>
        );
      })}
    </div>
  );
}

async function copyNames(names: string[]) {
  try {
    await navigator.clipboard.writeText(names.join("\n"));
    toast(`Copied ${names.length} ${names.length === 1 ? "name" : "names"}`);
  } catch {
    toast("Could not copy");
  }
}

// After a shift ends, whoever never checked in can be marked absent in one go (undoable); it sits under the header so it is there without scrolling.
function Rest({ rows, onRest }: { rows: SignupRow[]; onRest: (ids: string[]) => void }) {
  const open = rows.filter((r) => r.slot === "confirmed" && r.attendance === "signed_up").map((r) => r.id);
  if (!open.length) return null;
  return (
    <div className="flex h-8 items-center px-4 max-[899px]:px-5">
      <button onClick={() => onRest(open)} className="-ml-2 h-7 rounded-control px-2 text-[12px] text-ink-2 hover:bg-panel hover:text-ink">
        Mark rest absent <span className="num text-ink-3">{open.length}</span>
      </button>
    </div>
  );
}

function Row({ r, grid, cols, current, selected, onPick, onCheck }: RowProps & { r: SignupRow; grid: string; cols: Cols }) {
  const s = statusOf(r);
  const on = selected.has(r.id);
  return (
    <div
      data-row={r.id}
      role="row"
      onClick={() => onPick(r.id)}
      style={{ "--cols": grid } as React.CSSProperties}
      className={cn(
        "group/row relative grid h-8 cursor-default items-center gap-3 border-b border-line/70 px-4 max-[899px]:px-5 min-[900px]:[grid-template-columns:var(--cols)]",
        "max-[899px]:h-auto max-[899px]:min-h-16 max-[899px]:grid-cols-[28px_minmax(0,1fr)_auto] max-[899px]:gap-x-3 max-[899px]:gap-y-0.5 max-[899px]:py-2 max-[899px]:text-[16px]",
        on ? "bg-wash" : "hover:bg-panel",
      )}
    >
      {current === r.id && <span className="absolute inset-y-0 left-0 w-0.5 bg-accent" />}
      <span className="max-[899px]:row-span-2 max-[899px]:self-center">
        <Checkbox on={on} visible={selected.size > 0} onClick={(e) => (e.stopPropagation(), onCheck(r.id, e.shiftKey))} />
      </span>
      <span className="flex min-w-0 items-center font-medium max-[899px]:col-start-2 max-[899px]:row-start-1">
        <span className="truncate">{r.student.name}</span>
        <GradeChip grade={r.student.grade} className="ml-2 shrink-0 min-[900px]:hidden" />
      </span>
      {cols.grade && <span className="num text-ink-2 max-[899px]:hidden">{r.student.grade ?? "—"}</span>}
      {cols.io && (
        <span className="num text-ink-2 max-[899px]:col-start-3 max-[899px]:row-start-2 max-[899px]:text-right max-[899px]:text-[14px]">
          {!r.checkedIn && !r.checkedOut ? (
            <span className="text-ink-3 max-[899px]:hidden">—</span>
          ) : (
            <>
              {r.checkedIn ? <Arrival at={r.checkedIn} start={r.shift.start} /> : <span className="text-ink-3">—</span>}
              {r.checkedOut && (
                <>
                  <span className="px-1 text-ink-3">–</span>
                  {clock(r.checkedOut)}
                </>
              )}
            </>
          )}
        </span>
      )}
      <span className="flex items-center gap-2 text-ink-2 max-[899px]:col-start-2 max-[899px]:row-start-2 max-[899px]:text-[14px]">
        <Glyph state={s.glyph} />
        {s.label}
      </span>
      {cols.hours && <span className="num text-right text-ink-2 max-[899px]:col-start-3 max-[899px]:row-start-1">{r.credit !== undefined ? hours(r.credit) : <span className="text-ink-3 max-[899px]:hidden">—</span>}</span>}
    </div>
  );
}
