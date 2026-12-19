"use client";

import type { SignupRow } from "@/db/types";
import { Glyph, type GlyphState } from "@/ui/glyph";
import { cn } from "@/lib/cn";
import { clock, dayShort } from "@/lib/time";
import { COLUMNS, statusOf, type Column } from "./status";
import { Checkbox, type RowProps } from "./table";

const HEAD: Record<Column, GlyphState> = { signed: "open", here: "live", present: "done", absent: "absent", waitlist: "waitlist" };

export function SignupBoard({
  columns,
  showShift,
  current,
  selected,
  onPick,
  onCheck,
}: RowProps & { columns: Record<Column, SignupRow[]>; showShift: boolean }) {
  return (
    <div className="grid h-full grid-cols-5 gap-6 px-4 py-3 max-[899px]:h-auto max-[899px]:grid-cols-1 max-[899px]:gap-4 max-[899px]:pb-6">
      {COLUMNS.map((c) => (
        <section key={c.id} className={cn("flex min-h-0 flex-col", columns[c.id].length === 0 && "max-[899px]:hidden")}>
          <div className="mb-2 flex h-7 items-center gap-2 text-[13px] max-[899px]:text-[15px]">
            <Glyph state={HEAD[c.id]} />
            <span className="font-medium">{c.label}</span>
            <span className="num text-ink-3">{columns[c.id].length}</span>
          </div>
          <div className="scroll-y flex flex-1 flex-col divide-y divide-line/60 border-t border-line/60 pb-16 max-[899px]:pb-0">
            {columns[c.id].map((r) => {
              const on = selected.has(r.id);
              const st = statusOf(r);
              return (
                <div
                  key={r.id}
                  data-row={r.id}
                  onClick={() => onPick(r.id)}
                  className={cn(
                    "group/row relative cursor-default px-2 py-2 max-[899px]:py-3 max-[899px]:text-[16px]",
                    on ? "bg-wash" : "bg-bg hover:bg-panel",
                  )}
                >
                  {current === r.id && <span className="absolute inset-y-0 left-0 w-0.5 bg-accent" />}
                  <div className="flex items-center gap-2">
                    <span className="flex-1 truncate font-medium">{r.student.name}</span>
                    <Checkbox on={on} visible={selected.size > 0} onClick={(e) => (e.stopPropagation(), onCheck(r.id, e.shiftKey))} />
                  </div>
                  <div className="num mt-0.5 flex items-center gap-2 text-[12px] text-ink-3 max-[899px]:text-[14px]">
                    {r.student.grade && <span>Grade {r.student.grade}</span>}
                    {showShift && <span className="truncate">{dayShort(r.shift.date)}</span>}
                    {r.checkedIn && <span>{clock(r.checkedIn)}</span>}
                    {(r.attendance === "review" || r.attendance === "missing_checkout") && <span className="text-warn">{st.label}</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
