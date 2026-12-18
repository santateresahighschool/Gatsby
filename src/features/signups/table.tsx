"use client";

import { Tick } from "@/ui/tick";
import type { ShiftWithCounts, SignupRow } from "@/db/types";
import { Glyph } from "@/ui/glyph";
import { cn } from "@/lib/cn";
import { clock, dayShort, hours, isLive, isPast, range } from "@/lib/time";
import { GroupHeader } from "@/features/teacher/group";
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
        "grid size-4 place-items-center rounded-[4px] border transition-opacity duration-100",
        on ? "border-accent bg-accent text-white" : "border-[oklch(0.82_0.006_85)] bg-bg",
        !on && !visible && "opacity-0 group-hover/row:opacity-100",
      )}
    >
      {on && <Tick size={11} />}
    </button>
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
  ...row
}: RowProps & {
  groups: Group[];
  cols: Cols;
  shut: Record<string, boolean>;
  onToggle: (id: string) => void;
  onAdd: (s: ShiftWithCounts) => void;
}) {
  const grid = template(cols);
  return (
    <div>
      <div style={{ gridTemplateColumns: grid }} className="grid h-7 items-center gap-3 border-b border-line px-4 text-[12px] text-ink-3">
        <span />
        <span>Name</span>
        {cols.grade && <span>Grade</span>}
        {cols.io && <span>In / out</span>}
        <span>Status</span>
        {cols.hours && <span className="text-right">Hours</span>}
      </div>
      {groups.map(({ shift, rows }) => {
        const state = isLive(shift.date, shift.start, shift.end) ? "live" : isPast(shift.date, shift.end) ? "done" : shift.filled >= shift.capacity ? "full" : shift.filled > 0 ? "filling" : "open";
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
            />
            {!shut[shift.id] && rows.map((r) => <Row key={r.id} r={r} grid={grid} cols={cols} {...row} />)}
          </section>
        );
      })}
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
      style={{ gridTemplateColumns: grid }}
      className={cn(
        "group/row relative grid h-8 cursor-default items-center gap-3 border-b border-line/70 px-4",
        on ? "bg-wash" : "hover:bg-panel",
      )}
    >
      {current === r.id && <span className="absolute inset-y-0 left-0 w-0.5 bg-accent" />}
      <Checkbox on={on} visible={selected.size > 0} onClick={(e) => (e.stopPropagation(), onCheck(r.id, e.shiftKey))} />
      <span className="truncate font-medium">{r.student.name}</span>
      {cols.grade && <span className="num text-ink-2">{r.student.grade}</span>}
      {cols.io && (
        <span className="num text-ink-2">
          {!r.checkedIn && !r.checkedOut ? (
            <span className="text-ink-3">—</span>
          ) : (
            <>
              {r.checkedIn ? clock(r.checkedIn) : <span className="text-ink-3">—</span>}
              <span className="px-1 text-ink-3">–</span>
              {r.checkedOut ? clock(r.checkedOut) : <span className="text-ink-3">—</span>}
            </>
          )}
        </span>
      )}
      <span className="flex items-center gap-2 text-ink-2">
        <Glyph state={s.glyph} />
        {s.label}
      </span>
      {cols.hours && <span className="num text-right text-ink-2">{r.credit !== undefined ? hours(r.credit) : <span className="text-ink-3">—</span>}</span>}
    </div>
  );
}
