"use client";

import { touchFirst } from "@/lib/keyboard-inset";
import { useState } from "react";
import type { SignupRow } from "@/db/types";
import { Button } from "@/ui/button";
import { Dialog } from "@/ui/dialog";
import { useSchoolClock } from "@/lib/school-clock";
import { dayShort, range } from "@/lib/time";
import { useTeacher } from "@/features/teacher/store";

export type BatchKind = "hours" | "shift";

const field = "h-9 max-[899px]:h-11 max-[899px]:text-[16px] w-full rounded-control border border-line bg-bg px-2.5 text-[13px] outline-none placeholder:text-ink-3 focus:border-accent";

// Two tiny dialogs behind the action bar; each is one field or one list.
export function BatchDialog({ kind, rows, onClose, onDone }: { kind: BatchKind | null; rows: SignupRow[]; onClose: () => void; onDone: () => void }) {
  const t = useTeacher();
  const sc = useSchoolClock();
  const [value, setValue] = useState("");
  const close = () => {
    setValue("");
    onClose();
  };
  const done = () => {
    setValue("");
    onDone();
  };
  const upcoming = t.shifts.filter((s) => !sc.isPast(s.date, s.end));

  return (
    <Dialog open={!!kind} onOpenChange={(o) => !o && close()} title={kind === "hours" ? "Add hours" : "Add to shift"} sheet top="30vh" className="w-[360px]">
      {kind === "hours" && (
        <form
          className="flex gap-2 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            const h = Number(value);
            if (!h) return;
            t.addHours([...new Set(rows.map((r) => r.studentId))], h, "Added from signups");
            done();
          }}
        >
          <input autoFocus={!touchFirst()} type="number" step="any" value={value} onChange={(e) => setValue(e.target.value)} placeholder="Hours" aria-label="Hours to add" className={`num ${field}`} />
          <Button type="submit" variant="primary" size="md" disabled={!Number(value)}>
            Add
          </Button>
        </form>
      )}
      {kind === "shift" && (
        <div className="scroll-y flex max-h-72 flex-col p-1.5">
          {upcoming.map((s) => (
            <button
              key={s.id}
              onClick={() => {
                t.addToShift(rows.map((r) => r.studentId), s.id);
                done();
              }}
              className="flex h-8 items-center justify-between gap-4 rounded-control px-2 text-left text-[13px] hover:bg-panel"
            >
              <span className="truncate">{s.title}</span>
              <span className="num shrink-0 text-ink-3">
                {dayShort(s.date)} {range(s.start, s.end)}
              </span>
            </button>
          ))}
        </div>
      )}
    </Dialog>
  );
}
