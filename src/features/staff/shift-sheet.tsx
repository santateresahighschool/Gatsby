"use client";

import { useEffect, useState } from "react";
import { Sheet } from "@/ui/drawer";
import { FLUSH_SHEET } from "@/features/student/fmt";
import { useSchoolClock } from "@/lib/school-clock";
import { clock, hours, range, weekdayShort } from "@/lib/time";
import { staffOnNight } from "./actions";

export type SheetShift = {
  id: string; title: string; role: string; location: string; date: string; start: string; end: string;
  paid: boolean; hours?: number | null; spots?: string;
};

// "Fri 6:45", the way a duty is named in toasts and the admin strip.
// Flush on a phone, and as wide as the page (560 px) on a laptop instead of the whole screen.
export const STAFF_SHEET = `${FLUSH_SHEET} lg:max-w-[560px]`;

export const when = (date: string, start: string) => `${weekdayShort(date)} ${clock(start)}`;

type Crew = { name: string; role: string }[];
const crews = new Map<string, Crew>();

// Details of one shift and who else from staff works that night. The action (Claim, Drop) comes in as children.
export function ShiftSheet({ shift, onClose, children }: { shift: SheetShift | null; onClose: () => void; children?: React.ReactNode }) {
  const sc = useSchoolClock();
  const [crew, setCrew] = useState<{ id: string; list: Crew } | null>(null);
  const id = shift?.id;
  useEffect(() => {
    if (!id) return;
    let live = true;
    const hit = crews.get(id);
    if (hit) queueMicrotask(() => live && setCrew({ id, list: hit }));
    else
      staffOnNight(id)
        .then((list) => {
          crews.set(id, list);
          if (live) setCrew({ id, list });
        })
        .catch(() => {});
    return () => {
      live = false;
    };
  }, [id]);
  const list = crew && crew.id === id ? crew.list : null;
  return (
    <Sheet open={!!shift} onOpenChange={(v) => !v && onClose()} title={shift?.role ?? "Shift"} className={STAFF_SHEET}>
      {shift && (
        <div>
          <h2 className="display text-[20px] leading-[26px]">{shift.role}</h2>
          {shift.title !== shift.role && <p className="mt-0.5 text-ink-2">{shift.title}</p>}
          <dl className="num mt-5 mb-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
            <dt className="text-ink-3">When</dt>
            <dd>
              {sc.dayLabel(shift.date).replace("Today, ", "Today ")}, {range(shift.start, shift.end)}
            </dd>
            <dt className="text-ink-3">Where</dt>
            <dd>{shift.location}</dd>
            {shift.spots && (
              <>
                <dt className="text-ink-3">Spots</dt>
                <dd>{shift.spots}</dd>
              </>
            )}
            {shift.paid && (
              <>
                <dt className="text-ink-3">Pay</dt>
                <dd>{shift.hours ? `Paid, ${hours(shift.hours)} h` : "Paid"}</dd>
              </>
            )}
            <dt className="text-ink-3">Staff</dt>
            <dd className={list?.length ? "" : "text-ink-3"}>
              {list === null ? "…" : list.length === 0 ? "Nobody yet" : list.map((p) => (p.role ? `${p.name} (${p.role})` : p.name)).join(", ")}
            </dd>
          </dl>
          {children}
        </div>
      )}
    </Sheet>
  );
}
