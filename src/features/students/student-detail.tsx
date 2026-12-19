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
import { splitLedger, type TermStart } from "./ledger-terms";

const sign = (n: number) => (n > 0 ? `+${hours(n)}` : n < 0 ? `−${hours(-n)}` : hours(n));
const GRID = "grid grid-cols-[96px_minmax(0,1fr)_minmax(0,1fr)_72px] items-center gap-3 max-[899px]:grid-cols-[minmax(0,1fr)_auto] max-[899px]:gap-y-0.5";

export function StudentDetail({ id, name, term, termStart, terms, ledger }: { id: string; name: string; term: string; termStart: string | null; terms: TermStart[]; ledger: HoursEntry[] }) {
  const { students, extraLedger, setGrade, setName } = useTeacher();
  const [editing, setEditing] = useState(false);
  const s = students.find((x) => x.id === id);
  const shownName = s?.name ?? name;
  const total = s?.hours ?? 0;
  const goal = s?.goal ?? 0;
  // A saved adjustment is in both lists once the page reloads, so the page's copy wins.
  const extra = (extraLedger[id] ?? []).filter((e) => !ledger.some((l) => l.id === e.id));
  const { current: rows, earlier } = splitLedger([...extra, ...ledger], terms, termStart);
  const pct = goal > 0 ? Math.min(1, Math.max(0, total / goal)) : 0;

  return (
    <>
      <ViewHeader crumbs={[{ label: "People", href: "/teacher/students" }, shownName]} />
      <div className="flex min-h-0 flex-1 max-[899px]:flex-col max-[899px]:overflow-y-auto">
        <div className="scroll-y flex-1 max-[899px]:flex-none max-[899px]:overflow-visible">
          <div className="max-w-[720px] px-8 py-8 max-[899px]:px-4 max-[899px]:py-6">
            <h1 className="display text-[22px] leading-7 max-[899px]:text-[28px] max-[899px]:leading-9">{shownName}</h1>
            <div className="mt-8 flex items-center max-[899px]:mt-5 justify-between gap-4">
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

            <div className="mt-10 max-[899px]:mt-8">
              <div className={cn(GRID, "h-8 text-[12px] text-ink-3 max-[899px]:hidden")}>
                <span>Date</span>
                <span>Entry</span>
                <span>Reason</span>
                <span className="text-right">Hours</span>
              </div>
              {rows.map((e) => (
                <LedgerRow key={e.id} e={e} />
              ))}
              {earlier.map((g) => (
                <div key={g.name} className="text-ink-3">
                  <div className="mt-6 border-t border-line pt-2 text-[12px]">{g.name}, not in the total</div>
                  {g.rows.map((e) => (
                    <LedgerRow key={e.id} e={e} />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>

        <aside className="scroll-y w-[280px] shrink-0 border-l border-line p-4 max-[899px]:w-full max-[899px]:overflow-visible max-[899px]:border-t max-[899px]:border-l-0 max-[899px]:px-4 max-[899px]:pb-8">
          <PropertyRow label="Name" edit={{ kind: "text", current: shownName, onSave: (v) => setName(id, v) }}>
            {shownName}
          </PropertyRow>
          <PropertyRow
            label="Grade"
            edit={{
              kind: "select",
              options: [...(s?.grade ? [] : [{ value: "", label: "No grade" }]), ...[9, 10, 11, 12].map((g) => ({ value: String(g), label: String(g) }))],
              current: String(s?.grade ?? ""),
              onSave: (v) => setGrade(id, Number(v)),
            }}
          >
            <span className="num">{s?.grade ?? "—"}</span>
          </PropertyRow>
          <PropertyRow label="Goal">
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

function LedgerRow({ e }: { e: HoursEntry }) {
  return (
    <div className={cn(GRID, "min-h-8 border-t border-line/60 py-1 max-[899px]:min-h-14 max-[899px]:py-2.5", e.voidedReason && "text-ink-3 line-through")}>
      <span className="num text-ink-2 max-[899px]:col-start-1 max-[899px]:row-start-2 max-[899px]:text-[14px]">{dayShort(e.date)}</span>
      <span className="truncate max-[899px]:col-start-1 max-[899px]:row-start-1 max-[899px]:text-[16px]">{e.label}</span>
      <span className="truncate text-ink-2 empty:hidden max-[899px]:col-start-1 max-[899px]:row-start-3 max-[899px]:text-[14px]">
        {e.voidedReason ? `Voided: ${e.voidedReason}` : (e.reason ?? "")}
      </span>
      <span className="num text-right max-[899px]:col-start-2 max-[899px]:row-span-2 max-[899px]:row-start-1 max-[899px]:text-[16px]">{sign(e.hours)}</span>
    </div>
  );
}
