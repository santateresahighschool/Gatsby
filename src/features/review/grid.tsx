"use client";

import { useState } from "react";
import type { SignupRow } from "@/db/types";
import { Button } from "@/ui/button";
import { Glyph } from "@/ui/glyph";
import { GradeChip } from "@/ui/grade-chip";
import { Kbd } from "@/ui/kbd";
import { cn } from "@/lib/cn";
import { dayShort, hours } from "@/lib/time";
import { GroupHeader } from "@/features/teacher/group";
import { credit } from "./review-card";
import { FLAG, missing, type Decision } from "./stage";

// Every chip is a decision. Confirm waits until none is left open, so a flagged row cannot slip through unmarked.
export function Grid({
  queue,
  pick,
  flip,
  shifts,
  onConfirm,
}: {
  queue: SignupRow[];
  pick: (r: SignupRow) => Decision | undefined;
  flip: (r: SignupRow) => void;
  shifts: string[];
  onConfirm: () => void;
}) {
  const [shut, setShut] = useState<Record<string, boolean>>({});
  const left = queue.filter((r) => !pick(r)).length;
  const groups = shifts
    .map((id) => ({ id, rows: queue.filter((r) => r.shiftId === id) }))
    .filter((g) => g.rows.length > 0);

  return (
    <>
      <div className="scroll-y flex-1 pb-20">
        {groups.map((g) => {
          const s = g.rows[0].shift;
          return (
            <section key={g.id}>
              <GroupHeader
                label={s.title}
                meta={dayShort(s.date)}
                count={String(g.rows.length)}
                open={!shut[g.id]}
                onToggle={() => setShut((p) => ({ ...p, [g.id]: !p[g.id] }))}
              />
              {!shut[g.id] && (
                <div className="flex flex-wrap gap-2 p-4">
                  {g.rows.map((r) => {
                    const state = pick(r);
                    return (
                      <button
                        key={r.id}
                        title={r.flag ? `${FLAG[r.flag]}: pick present or absent` : undefined}
                        onClick={() => flip(r)}
                        className="inline-flex h-8 max-[899px]:h-11 items-center gap-2 rounded-control border border-line px-2.5 text-[13px] transition-colors hover:bg-panel"
                      >
                        <Glyph state={state === "present" ? "done" : state === "absent" ? "absent" : "open"} />
                        <span className={cn("font-medium", r.flag && "text-warn")}>{r.student.name}</span>
                        <GradeChip grade={r.student.grade} />
                        <span className={cn("num", r.flag ? "text-warn" : "text-ink-3")}>{missing(r) ? "—" : hours(credit(r))}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2">
        <Button variant="primary" size="md" onClick={onConfirm} disabled={left > 0}>
          {left > 0 ? `${left} left` : `Confirm ${queue.length}`}
          {left === 0 && <Kbd className="border-white/30 bg-transparent text-white/80 max-[899px]:hidden">⌘↵</Kbd>}
        </Button>
      </div>
    </>
  );
}
