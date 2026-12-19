"use client";

import { useState, useTransition } from "react";
import type { AssignAnswer, MyAssignment } from "@/db/types";
import { cn } from "@/lib/cn";
import { buzz } from "@/lib/device";
import { useSchoolClock } from "@/lib/school-clock";
import { local, range } from "@/lib/time";
import { dayHeading } from "@/features/student/fmt";
import { toast } from "@/ui/toast";
import { answer } from "./actions";

const CHOICES = [
  ["yes", "Yes"],
  ["maybe", "Maybe"],
  ["no", "No"],
] as const;

// Shifts an adviser asked this student to take. Three big answers; the one given stays marked so a mis-tap can be changed.
export function AskedOfYou({ items }: { items: MyAssignment[] }) {
  const sc = useSchoolClock();
  const [mine, setMine] = useState<Record<string, AssignAnswer>>({});
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [, start] = useTransition();
  const rows = items.filter((a) => !gone.has(a.id));
  if (!rows.length) return null;

  function pick(a: MyAssignment, to: "yes" | "maybe" | "no") {
    const before = mine[a.id] ?? a.answer;
    if (before === to) return;
    setMine((m) => ({ ...m, [a.id]: to }));
    buzz();
    start(async () => {
      const r = await answer(a.id, to);
      if (!r.ok) {
        setMine((m) => ({ ...m, [a.id]: before }));
        return void toast(r.error);
      }
      if (to === "yes") {
        setGone((g) => new Set([...g, a.id]));
        toast(r.slot === "waitlist" ? `${a.title} is full. You're on the waitlist.` : `You're in for ${a.title}`);
      } else toast(to === "maybe" ? "Marked Maybe" : "Told them No");
    });
  }

  return (
    <section aria-label="Asked of you" className="pt-4 min-[900px]:max-w-[720px]">
      <h2 className="pb-1 font-medium text-ink-3">Asked of you</h2>
      {rows.map((a) => {
        const now = mine[a.id] ?? a.answer;
        const d = local(a.startsAt, sc.tz);
        const e = local(a.endsAt, sc.tz);
        return (
          <div key={a.id} className="py-3">
            <p className="font-medium break-words">{a.title}</p>
            <p className="num text-ink-2">
              {dayHeading(d.date, sc.tz)}, {range(d.time, e.time)}
              {a.location && ` · ${a.location}`}
            </p>
            {a.assignedBy && <p className="text-ink-3">{a.assignedBy} asked you</p>}
            <div role="group" aria-label={`Can you do ${a.title}?`} className="mt-3 flex gap-2">
              {CHOICES.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={now === id}
                  onClick={() => pick(a, id)}
                  className={cn(
                    "hit h-11 flex-1 rounded-full border text-base font-medium transition-[transform,background-color] active:scale-[0.98]",
                    now === id ? "border-accent bg-accent text-white" : id === "yes" ? "border-accent text-accent" : "border-line text-ink-2",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </section>
  );
}
