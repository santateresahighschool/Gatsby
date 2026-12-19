"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import type { SignupRow } from "@/db/types";
import { Button } from "@/ui/button";
import { Glyph } from "@/ui/glyph";
import { Kbd } from "@/ui/kbd";
import { cn } from "@/lib/cn";
import { dayShort, hours } from "@/lib/time";
import { FLAG, type Decision } from "./stage";
import { credit } from "./review-card";
import { useMod } from "@/lib/device";

// Every chip is a decision. Confirm waits until none is left open, so a flagged row cannot slip through unmarked.
// Chips sit on a grid that wraps (two across on a phone), headings share the chips' left edge, and the count and Confirm
// live in a bar under the list, never over it.
export function Grid({
  queue,
  pick,
  was,
  onHours,
  flip,
  shifts,
  onConfirm,
}: {
  queue: SignupRow[];
  pick: (r: SignupRow) => Decision | undefined;
  was: (r: SignupRow) => number | undefined;
  onHours: (r: SignupRow) => void;
  flip: (r: SignupRow) => void;
  shifts: string[];
  onConfirm: () => void;
}) {
  const mod = useMod();
  const [shut, setShut] = useState<Record<string, boolean>>({});
  const left = queue.filter((r) => !pick(r)).length;
  const groups = shifts
    .map((id) => ({ id, rows: queue.filter((r) => r.shiftId === id) }))
    .filter((g) => g.rows.length > 0);

  return (
    <div className="flex min-h-0 flex-1 flex-col max-[899px]:pb-24">
      <div className="scroll-y flex-1 px-5 min-[900px]:px-4">
        {groups.map((g) => {
          const s = g.rows[0].shift;
          return (
            <section key={g.id} className="pb-4">
              <button
                onClick={() => setShut((p) => ({ ...p, [g.id]: !p[g.id] }))}
                aria-expanded={!shut[g.id]}
                className="flex h-12 w-full items-center gap-2 text-left min-[900px]:h-10"
              >
                <span className="truncate text-[16px] font-medium min-[900px]:text-[13px]">{s.title}</span>
                <span className="shrink-0 text-[15px] text-ink-3 min-[900px]:text-[13px]">{dayShort(s.date)}</span>
                <span className="num ml-auto shrink-0 text-[15px] text-ink-3 min-[900px]:text-[13px]">{g.rows.length}</span>
                <ChevronDown size={16} strokeWidth={1.5} className={cn("shrink-0 text-ink-3 transition-transform", shut[g.id] && "-rotate-90")} />
              </button>
              {!shut[g.id] && (
                <div className="grid grid-cols-2 gap-2 min-[900px]:grid-cols-[repeat(auto-fill,minmax(200px,1fr))]">
                  {g.rows.map((r) => {
                    const state = pick(r);
                    const before = was(r);
                    // The chip flips the mark; its hours open the hours sheet for that row, and a staged change shows in ink.
                    return (
                      <div key={r.id} className="flex h-11 min-w-0 items-stretch rounded-control border border-line text-[15px] min-[900px]:h-8 min-[900px]:text-[13px]">
                        <button
                          title={r.flag ? `${FLAG[r.flag]}: pick present or absent` : undefined}
                          onClick={() => flip(r)}
                          className="flex min-w-0 flex-1 items-center gap-2 rounded-l-control pl-3 transition-colors hover:bg-panel"
                        >
                          <Glyph state={state === "present" ? "done" : state === "absent" ? "absent" : "open"} />
                          <span className={cn("min-w-0 flex-1 truncate text-left font-medium", r.flag && "text-warn")}>{r.student.name}</span>
                        </button>
                        <button
                          onClick={() => onHours(r)}
                          disabled={state === "absent"}
                          aria-label={`Hours for ${r.student.name}`}
                          title={before !== undefined ? `Was ${hours(before)}` : "Change hours"}
                          className={cn("num shrink-0 rounded-r-control px-3 transition-colors hover:bg-panel disabled:hover:bg-transparent max-[374px]:hidden min-[900px]:px-2", before !== undefined ? "font-medium text-ink" : r.flag ? "text-warn" : "text-ink-3")}
                        >
                          {hours(credit(r))}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>
      <div className="flex shrink-0 items-center justify-between gap-3 px-5 pt-2 pb-2 min-[900px]:px-4 min-[900px]:pb-4">
        <span className="num text-[15px] text-ink-3 min-[900px]:text-[13px]">{left > 0 ? `${left} left` : ""}</span>
        <Button variant="primary" size="md" onClick={onConfirm} disabled={left > 0} className="max-[899px]:h-11 max-[899px]:px-5 max-[899px]:text-[15px]">
          Confirm {queue.length}
          <Kbd className="border-white/30 bg-transparent text-white/80 max-[899px]:hidden">{mod}↵</Kbd>
        </Button>
      </div>
    </div>
  );
}
