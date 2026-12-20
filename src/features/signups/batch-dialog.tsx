"use client";

import { touchFirst } from "@/lib/keyboard-inset";
import { useState } from "react";
import type { SignupRow } from "@/db/types";
import { Button } from "@/ui/button";
import { Dialog } from "@/ui/dialog";
import { useSchoolClock } from "@/lib/school-clock";
import { dayShort, range } from "@/lib/time";
import { seats } from "./capacity";
import { Segmented } from "@/features/teacher/header";
import { useTeacher } from "@/features/teacher/store";

export type BatchKind = "hours" | "shift" | "move";

const field = "h-9 max-[899px]:h-11 max-[899px]:text-[16px] w-full rounded-control border border-line bg-bg px-2.5 text-[13px] outline-none placeholder:text-ink-3 focus:border-accent";

// Two tiny dialogs behind the action bar; each is one field or one list.
export function BatchDialog({ kind, rows, onClose, onDone }: { kind: BatchKind | null; rows: SignupRow[]; onClose: () => void; onDone: () => void }) {
  const t = useTeacher();
  const sc = useSchoolClock();
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("");
  const [sign, setSign] = useState<"add" | "sub">("add");
  const close = () => {
    setValue("");
    setReason("");
    onClose();
  };
  const done = () => {
    setValue("");
    setReason("");
    onDone();
  };
  const people = [...new Set(rows.map((r) => r.studentId))];
  const move = kind === "move";
  const upcoming = t.shifts.filter((s) => !sc.isPast(s.date, s.end) && !(move && rows.some((r) => r.shiftId === s.id)));

  return (
    <Dialog open={!!kind} onOpenChange={(o) => !o && close()} title={kind === "hours" ? "Change hours" : kind === "move" ? "Move to shift" : "Add to shift"} sheet top="30vh" className="w-[360px]">
      {kind === "hours" && (
        <form
          className="flex flex-col gap-3 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            const h = Number(value) * (sign === "sub" ? -1 : 1);
            if (!h) return;
            t.addHours(people, h, reason);
            done();
          }}
        >
          <p className="px-0.5 text-[13px] text-ink-2 max-[899px]:text-[15px]">
            <span className="font-medium text-ink">Change hours</span> for {people.length === 1 ? "1 student" : `${people.length} students`}
          </p>
          <Segmented
            items={[
              { id: "add", label: "Add" },
              { id: "sub", label: "Subtract" },
            ]}
            value={sign}
            onChange={setSign}
          />
          <div className="flex gap-1.5">
            {["0.5", "1", "2", "3"].map((h) => (
              <button key={h} type="button" onClick={() => setValue(h)} className={`num h-9 min-w-0 flex-1 rounded-control border text-[13px] max-[899px]:h-11 max-[899px]:text-[15px] ${value === h ? "border-accent bg-panel text-ink" : "border-line text-ink-2 hover:bg-panel"}`}>
                {sign === "sub" ? "−" : "+"}{h}
              </button>
            ))}
          </div>
          <input autoFocus={!touchFirst()} type="number" inputMode="decimal" step="any" value={value} onChange={(e) => setValue(e.target.value)} placeholder="Hours" aria-label={sign === "sub" ? "Hours to subtract" : "Hours to add"} className={`num ${field}`} />
          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (optional, the student sees it)" aria-label="Reason" className={field} />
          <Button type="submit" variant="primary" size="md" disabled={!Number(value)} className="w-full max-[899px]:h-11">
            {sign === "sub" ? "Subtract" : "Add"}
          </Button>
        </form>
      )}
      {(kind === "shift" || move) && (
        <div className="scroll-y flex max-h-72 flex-col p-1.5">
          {upcoming.map((s) => (
            <button
              key={s.id}
              onClick={() => {
                if (move) t.move(rows.map((r) => r.id), s.id);
                else void t.addToShift(rows.map((r) => r.studentId), s.id);
                done();
              }}
              className="flex h-8 items-center justify-between gap-4 rounded-control px-2 text-left text-[13px] hover:bg-panel max-[899px]:h-11 max-[899px]:text-[16px]"
            >
              <span className="truncate">{s.title}</span>
              <span className="num shrink-0 text-ink-3">
                {dayShort(s.date)} {range(s.start, s.end)} · <span className={s.capacity > 0 && s.filled >= s.capacity ? "text-bad" : ""}>{seats(s)}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </Dialog>
  );
}
