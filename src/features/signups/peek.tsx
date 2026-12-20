"use client";

import Link from "next/link";
import { X } from "lucide-react";
import type { SignupRow } from "@/db/types";
import { Button } from "@/ui/button";
import { Kbd } from "@/ui/kbd";
import { cn } from "@/lib/cn";
import { clock, dayShort, duration, hours, range } from "@/lib/time";
import { PropertyRow } from "@/features/teacher/property";
import { useTeacher } from "@/features/teacher/store";
import { ATTENDANCE, statusOf } from "./status";

// The peek is a 400px column beside the list on desktop, where the list gives up width instead of being covered; below 900px it is a bottom sheet over a dimmed page.
export function Peek({ row, open, onClose, onShift, onMove }: { row: SignupRow | null; open: boolean; onClose: () => void; onShift: (id: string) => void; onMove: () => void }) {
  const t = useTeacher();
  const st = row && statusOf(row);

  const setTime = (key: "checkedIn" | "checkedOut") => (v: string) => row && t.setTime(row.id, key, v);

  return (
    <>
    {open && <button aria-label="Close peek" tabIndex={-1} onClick={onClose} className="overlay fixed inset-0 z-30 min-[900px]:hidden" />}
    <aside
      aria-label="Signup details"
      aria-hidden={!open}
      inert={!open}
      className={cn(
        "shrink-0 overflow-hidden transition-[width] ease-out-expo max-[899px]:fixed max-[899px]:inset-x-0 max-[899px]:mx-auto max-[899px]:max-w-[480px] max-[899px]:bottom-0 max-[899px]:z-40 max-[899px]:w-full max-[899px]:max-h-[85dvh] max-[899px]:overflow-y-auto max-[899px]:rounded-t-[20px] max-[899px]:shadow-[0_-8px_32px_oklch(0_0_0/0.12)]",
        open ? "w-[400px]" : "w-0 max-[899px]:hidden",
      )}
    >
      <div className="flex h-full w-[400px] flex-col border-l border-line bg-panel max-[899px]:w-full max-[899px]:border-l-0 max-[899px]:pb-[env(safe-area-inset-bottom)]">
        {row && st && (
          <>
            <div className="flex h-11 shrink-0 items-center justify-between px-4">
              {row.slot === "waitlist" ? (
                <span />
              ) : (
                <span className="-ml-2 flex items-center gap-0.5">
                  {(["present", "absent"] as const).map((to) => (
                    <Button key={to} onClick={() => t.mark([row.id], to)} disabled={row.attendance === to} size="row">
                      {to === "present" ? "Present" : "Absent"}
                      <Kbd className="max-[899px]:hidden">{to === "present" ? "A" : "N"}</Kbd>
                    </Button>
                  ))}
                </span>
              )}
              <button aria-label="Close peek" onClick={onClose} className="grid size-7 place-items-center rounded-control text-ink-3 hover:bg-line hover:text-ink relative after:absolute after:-inset-2 after:content-['']">
                <X size={15} strokeWidth={1.5} />
              </button>
            </div>
            <div className="px-4 pt-2 pb-5">
              <h2 className="display text-[20px] leading-7">{row.student.name}</h2>
              {row.student.grade && <p className="text-ink-3">Grade {row.student.grade}</p>}
            </div>
            <div className="flex flex-col gap-0.5 px-4">
              <PropertyRow
                label="Status"
                edit={{
                  kind: "select",
                  current: row.attendance,
                  // The other statuses follow from the check-in and the review, so only these two are a choice.
                  options: ATTENDANCE.filter((a) => a.id === "present" || a.id === "absent" || a.id === row.attendance).map((a) => ({ value: a.id, label: a.label })),
                  onSave: (v) => (v === "present" || v === "absent") && v !== row.attendance && void t.mark([row.id], v),
                }}
              >
                {st.label}
              </PropertyRow>
              <PropertyRow label="Check-in" empty="Set time" edit={{ kind: "time", current: row.checkedIn ?? "", prefill: row.shift.start, onSave: setTime("checkedIn") }}>
                {row.checkedIn && <span className="num">{clock(row.checkedIn, true)}</span>}
              </PropertyRow>
              <PropertyRow label="Check-out" empty="Set time" edit={{ kind: "time", current: row.checkedOut ?? "", prefill: row.shift.end, onSave: setTime("checkedOut") }}>
                {row.checkedOut && <span className="num">{clock(row.checkedOut, true)}</span>}
              </PropertyRow>
              <PropertyRow label="Hours">{row.credit !== undefined && <span className="num">{hours(row.credit)}</span>}</PropertyRow>
              <PropertyRow label="Shift" edit={{ kind: "action", onClick: () => onShift(row.shiftId) }}>
                {row.shift.title}
              </PropertyRow>
              <PropertyRow label="When">
                <span className="num">
                  {dayShort(row.shift.date)}, {range(row.shift.start, row.shift.end)}
                  <span className="text-ink-3">  ({hours(duration(row.shift.start, row.shift.end))} h)</span>
                </span>
              </PropertyRow>
            </div>
            <div className="mt-auto flex flex-wrap items-center gap-x-1 px-4 pb-4">
              <Link href={`/teacher/students/${row.studentId}`} className="-ml-2 flex h-8 items-center rounded-control px-2 text-[13px] font-medium text-accent hover:bg-wash max-[899px]:h-11 max-[899px]:text-[16px]">
                Open {row.student.name.split(" ")[0]}
              </Link>
              <button onClick={onMove} className="flex h-8 items-center rounded-control px-2 text-[13px] text-ink-2 hover:bg-line hover:text-ink max-[899px]:h-11 max-[899px]:text-[16px]">
                Move to shift
              </button>
              <button
                onClick={() => {
                  t.remove([row.id]);
                  onClose();
                }}
                className="flex h-8 items-center rounded-control px-2 text-[13px] text-bad hover:bg-line max-[899px]:h-11 max-[899px]:text-[16px]"
              >
                Remove from shift
              </button>
            </div>
          </>
        )}
      </div>
    </aside>
    </>
  );
}
