"use client";

import { useState } from "react";
import type { HoursEntry } from "@/db/types";
import { Button } from "@/ui/button";
import { cn } from "@/lib/cn";
import { dayShort, hours } from "@/lib/time";
import { ViewHeader } from "@/features/teacher/header";
import { PropertyRow } from "@/features/teacher/property";
import { useTeacher } from "@/features/teacher/store";
import { EditHours } from "./edit-hours";

const sign = (n: number) => (n > 0 ? `+${hours(n)}` : n < 0 ? `−${hours(-n)}` : hours(n));
const GRID = "grid grid-cols-[96px_minmax(0,1fr)_minmax(0,1fr)_72px] items-center gap-3";

export function StudentDetail({ id, name, term, ledger }: { id: string; name: string; term: string; ledger: HoursEntry[] }) {
  const { students, extraLedger, patchStudent } = useTeacher();
  const [editing, setEditing] = useState(false);
  const s = students.find((x) => x.id === id);
  const total = s?.hours ?? 0;
  const goal = s?.goal ?? 0;
  const rows = [...(extraLedger[id] ?? []), ...ledger];
  const pct = goal > 0 ? Math.min(1, Math.max(0, total / goal)) : 0;

  return (
    <>
      <ViewHeader crumbs={["Students", name]} />
      <div className="flex min-h-0 flex-1">
        <div className="scroll-y flex-1">
          <div className="max-w-[720px] px-8 py-8">
            <h1 className="display text-[22px] leading-7">{name}</h1>
            <div className="mt-8 flex items-end justify-between gap-4">
              <div className="num text-[28px] leading-8 font-medium">
                {hours(total)} <span className="text-[13px] font-normal text-ink-3">of {hours(goal)} h</span>
              </div>
              <Button variant="outline" onClick={() => setEditing(true)}>
                Edit hours
              </Button>
            </div>
            <div className="mt-3 h-1 overflow-hidden rounded-full bg-panel">
              <div className="h-full origin-left rounded-full bg-accent" style={{ transform: `scaleX(${pct})` }} />
            </div>

            <div className="mt-10">
              <div className={cn(GRID, "h-8 text-[12px] text-ink-3")}>
                <span>Date</span>
                <span>Entry</span>
                <span>Reason</span>
                <span className="text-right">Hours</span>
              </div>
              {rows.map((e) => (
                <div key={e.id} className={cn(GRID, "min-h-8 border-t border-line/60 py-1", e.voidedReason && "text-ink-3 line-through")}>
                  <span className="num text-ink-2">{dayShort(e.date)}</span>
                  <span className="truncate">{e.label}</span>
                  <span className="truncate text-ink-2">
                    {e.voidedReason ? `Voided: ${e.voidedReason}` : (e.reason ?? "")}
                  </span>
                  <span className="num text-right">{sign(e.hours)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <aside className="scroll-y hidden w-[280px] shrink-0 border-l border-line p-4 md:block">
          <PropertyRow
            label="Grade"
            edit={{
              kind: "select",
              options: [9, 10, 11, 12].map((g) => ({ value: String(g), label: String(g) })),
              current: String(s?.grade ?? ""),
              onSave: (v) => patchStudent(id, { grade: Number(v) as 9 | 10 | 11 | 12 }, `Grade set to ${v}`),
            }}
          >
            <span className="num">{s?.grade}</span>
          </PropertyRow>
          <PropertyRow
            label="Goal"
            edit={{
              kind: "number",
              current: String(goal),
              onSave: (v) => Number(v) > 0 && patchStudent(id, { goal: Number(v) }, `Goal set to ${v} h`),
            }}
          >
            <span className="num">{hours(goal)} h</span>
          </PropertyRow>
          <PropertyRow label="Hours" edit={{ kind: "action", onClick: () => setEditing(true) }}>
            <span className="num">{hours(total)}</span>
          </PropertyRow>
          <PropertyRow label="Term">{term}</PropertyRow>
          <PropertyRow label="Rank">
            <span className="num">#{s?.rank}</span>
          </PropertyRow>
        </aside>
      </div>
      <EditHours open={editing} onOpenChange={setEditing} studentId={id} current={total} />
    </>
  );
}
