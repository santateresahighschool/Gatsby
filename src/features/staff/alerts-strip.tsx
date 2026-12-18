"use client";

import { useState } from "react";
import type { StaffAlert } from "@/db/duties";
import { Glyph } from "@/ui/glyph";
import { useSchoolClock } from "@/lib/school-clock";
import { local } from "@/lib/time";
import { seeStaffAlert } from "./actions";
import { when } from "./shift-sheet";
import { omit, write } from "./use-save";

// Late drops the admins have not seen, under Today's header. In-app only: S1 sends no email or text (ADR 0030).
export function StaffAlerts({ alerts }: { alerts: StaffAlert[] }) {
  const { tz } = useSchoolClock();
  const [seen, setSeen] = useState<Record<string, true>>({});
  const shown = alerts.filter((a) => !seen[a.id]);
  if (!shown.length) return null;
  return (
    <div className="border-b border-line">
      {shown.map((a) => {
        const at = local(a.startsAt, tz);
        return (
          <div key={a.id} className="flex h-9 items-center gap-3 px-4">
            <Glyph state="review" />
            <span className="min-w-0 flex-1 truncate">
              <span className="font-medium">{a.name}</span> dropped {a.role}, {when(at.date, at.time)}
              <span className="text-ink-2">: {a.reason}</span>
            </span>
            <button
              className="rounded-control px-2 text-[12px] text-ink-2 hover:bg-line hover:text-ink"
              onClick={() =>
                void write({
                  label: "Marked seen",
                  apply: () => setSeen((s) => ({ ...s, [a.id]: true })),
                  revert: () => setSeen((x) => omit(x, a.id)),
                  commit: () => seeStaffAlert(a.id),
                })
              }
            >
              Seen
            </button>
          </div>
        );
      })}
    </div>
  );
}
