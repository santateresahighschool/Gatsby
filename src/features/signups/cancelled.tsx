"use client";

import { useEffect, useState } from "react";
import type { CancelledSignup } from "@/db";
import { GradeChip } from "@/ui/grade-chip";
import { loadCancelled } from "./cancelled-actions";

// The people who cancelled their own signup on this shift, greyed under the roster with when they did it. A cancel in the
// last 24 hours before the start is marked Late. `on` is who is signed up now, so someone who cancelled and came back is not listed.
export function CancelledRows({ shiftId, on, version }: { shiftId: string; on: Set<string>; version: number }) {
  const [rows, setRows] = useState<CancelledSignup[]>([]);
  useEffect(() => {
    let live = true;
    void loadCancelled(shiftId).then((r) => live && setRows(r));
    return () => {
      live = false;
    };
  }, [shiftId, version]);
  const shown = rows.filter((r) => !on.has(r.studentId));
  if (!shown.length) return null;
  return (
    <section aria-label="Cancelled signups" className="px-3 pt-4 pb-6 text-ink-3 max-[899px]:px-4">
      <h3 className="px-2 pb-1 text-[13px] font-medium max-[899px]:text-[15px]">Cancelled</h3>
      {shown.map((r) => (
        <div key={r.id} className="flex min-h-8 items-center gap-3 px-2 text-[13px] max-[899px]:min-h-11 max-[899px]:text-[15px]">
          <span className="min-w-0 flex-1 truncate">
            {r.name} <GradeChip grade={r.grade} />
          </span>
          {r.late && <span className="shrink-0 font-medium text-warn">Late</span>}
          <span className="num shrink-0">{r.at}</span>
        </div>
      ))}
    </section>
  );
}
