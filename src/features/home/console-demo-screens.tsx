// The console preview's Review and Students screens (console-demo.tsx).
import type { SignupRow, StudentWithHours } from "@/db/types";
import { cn } from "@/lib/cn";
import { clock, dayShort, duration, hours } from "@/lib/time";

export type Decisions = Record<string, "present" | "absent">;

const hit = "hit grid h-11 md:h-8 place-items-center rounded-[8px] px-3 text-[13px] font-medium transition-colors";

export function ReviewScreen({ signups, decided, onDecide }: { signups: SignupRow[]; decided: Decisions; onDecide: (id: string, v: "present" | "absent" | undefined) => void }) {
  return (
    <div className="flex flex-col gap-2 p-4">
      {signups.map((r) => {
        const v = decided[r.id];
        return (
          <article key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[12px] border border-line p-4">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{r.student.name}</p>
              <p className="text-ink-2">
                {r.shift.title}, {dayShort(r.shift.date)}, {r.checkedIn ? clock(r.checkedIn) : ""} – {r.checkedOut ? clock(r.checkedOut) : "no check-out"}
              </p>
            </div>
            <span className="text-ink-2">{hours(duration(r.shift.start, r.shift.end))} hours</span>
            {v ? (
              <span className="flex items-center gap-2">
                <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", v === "present" ? "bg-ok/12 text-ok" : "bg-bad/10 text-bad")}>{v === "present" ? "Present" : "Absent"}</span>
                {/* token-ok: undo is a plain button in a preview */}
                <button type="button" onClick={() => onDecide(r.id, undefined)} className="hit h-11 px-2 text-ink-2 hover:text-ink md:h-auto">
                  Undo
                </button>
              </span>
            ) : (
              <span className="flex gap-2">
                {/* token-ok: decision buttons in a preview */}
                <button type="button" onClick={() => onDecide(r.id, "present")} className={cn(hit, "bg-ink text-bg hover:bg-ink/85")}>
                  Present
                </button>
                <button type="button" onClick={() => onDecide(r.id, "absent")} className={cn(hit, "bg-black/[0.05] text-ink hover:bg-black/[0.08]")}>
                  Absent
                </button>
              </span>
            )}
          </article>
        );
      })}
    </div>
  );
}

export function StudentsScreen({ students, goal }: { students: StudentWithHours[]; goal: number }) {
  return (
    <ul>
      {students.map((s) => (
        <li key={s.id} className="flex h-10 items-center gap-3 border-t border-line px-4 first:border-t-0">
          <span className="w-6 text-ink-3">{s.rank}</span>
          <span className="min-w-0 flex-1 truncate">{s.name}</span>
          <span className="hidden w-12 text-ink-2 sm:block">{s.grade}</span>
          <span className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-black/[0.06] sm:block">
            <span className="block h-full rounded-full bg-ink/70" style={{ width: `${Math.min(100, (s.hours / goal) * 100)}%` }} />
          </span>
          <span className="w-12 text-right text-ink-2">{hours(s.hours)}</span>
        </li>
      ))}
    </ul>
  );
}
