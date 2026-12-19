"use client";

import { useState, useTransition } from "react";
import type { AssignAnswer, MyAssignment } from "@/db/types";
import { cn } from "@/lib/cn";
import { buzz } from "@/lib/device";
import { useSchoolClock } from "@/lib/school-clock";
import { local, range } from "@/lib/time";
import { dayHeading } from "@/features/student/fmt";
import { say } from "@/features/student/errors";
import { within } from "@/features/student/within";
import { toast } from "@/ui/toast";
import { answer, type Answered } from "./actions";
import { layout } from "./asked-rows";

const CHOICES = [
  ["yes", "Yes"],
  ["maybe", "Maybe"],
  ["no", "No"],
] as const;

type Choice = (typeof CHOICES)[number][0];
// `shifts` has an entry for each asked shift the list can open, and whether a Yes would only reach the waitlist.
export type AskedShifts = Record<string, { full: boolean }>;

const add = (s: Set<string>, id: string) => new Set([...s, id]);

// Shifts an adviser asked this student to take. Two cards at a time, three big answers each; the one given stays marked so a mis-tap can be changed.
export function AskedOfYou({ items, shifts, onOpen }: { items: MyAssignment[]; shifts: AskedShifts; onOpen: (shiftId: string) => void }) {
  const sc = useSchoolClock();
  const [mine, setMine] = useState<Record<string, AssignAnswer>>({});
  const [gone, setGone] = useState<Set<string>>(new Set());
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const [reopened, setReopened] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState(false);
  const [, start] = useTransition();
  const rows = items.filter((a) => !gone.has(a.id));
  const now = (a: MyAssignment) => mine[a.id] ?? a.answer;
  const { shown, more } = layout(rows.map((a) => ({ id: a.id, answer: now(a) })), { touched, reopened, expanded });
  if (!rows.length) return null;

  // An answer that cannot reach the server says so and changes nothing; it never throws into the page.
  async function send(a: MyAssignment, to: Choice): Promise<Answered> {
    if (!navigator.onLine) return { ok: false, error: say("offline") };
    try {
      return await within<Answered>(answer(a.id, to), { ok: false, error: say("offline") });
    } catch {
      return { ok: false, error: say("error") };
    }
  }

  function pick(a: MyAssignment, to: Choice) {
    const before = now(a);
    if (before === to) return;
    if (!navigator.onLine) return void toast(say("offline"));
    setMine((m) => ({ ...m, [a.id]: to }));
    setTouched((t) => add(t, a.id));
    buzz();
    start(async () => {
      const r = await send(a, to);
      if (!r.ok) {
        setMine((m) => ({ ...m, [a.id]: before }));
        return void toast(r.error);
      }
      if (to !== "yes") return void toast(to === "maybe" ? "Marked Maybe" : "Told them No");
      setGone((g) => add(g, a.id));
      // The answer RPC does not hand back the signup, so Undo steps the answer back, which cancels the signup it made.
      const back = before === "no" ? "no" : "maybe";
      const undo = async () => {
        const u = await send(a, back);
        if (!u.ok) return void toast(u.error);
        setMine((m) => ({ ...m, [a.id]: back }));
        setGone((g) => new Set([...g].filter((x) => x !== a.id)));
      };
      toast(r.slot === "waitlist" ? `${a.title} is full. You're on the waitlist.` : `You're in for ${a.title}`, () => void undo());
    });
  }

  return (
    <section aria-label="Asked of you" className="pt-4 min-[900px]:max-w-[720px]">
      <h2 className="pb-1 font-medium text-ink-3">Asked of you</h2>
      {shown.map(({ id, kind }) => {
        const a = rows.find((r) => r.id === id)!;
        if (kind === "line") {
          return (
            <button key={id} type="button" onClick={() => setReopened((s) => add(s, id))} className="flex min-h-11 w-full items-center text-left text-ink-3 active:opacity-60">
              <span className="min-w-0 truncate">Said no to {a.title}</span>
              <span className="shrink-0 pl-1 font-medium text-accent">· Change</span>
            </button>
          );
        }
        const cur = now(a);
        const d = local(a.startsAt, sc.tz);
        const e = local(a.endsAt, sc.tz);
        const full = shifts[a.shiftId]?.full ?? false;
        return (
          <div key={id} className="py-3">
            {shifts[a.shiftId] ? (
              <button type="button" onClick={() => onOpen(a.shiftId)} className="block min-h-6 w-full text-left font-medium break-words active:opacity-60">
                {a.title}
              </button>
            ) : (
              <p className="font-medium break-words">{a.title}</p>
            )}
            <p className="num text-ink-2">
              {dayHeading(d.date, sc.tz)}, {range(d.time, e.time)}
              {a.location && ` · ${a.location}`}
            </p>
            {a.assignedBy && <p className="text-ink-3">{a.assignedBy} asked you</p>}
            <div role="group" aria-label={`Can you do ${a.title}?`} className="mt-3 flex gap-2">
              {CHOICES.map(([c, label]) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={cur === c}
                  onClick={() => pick(a, c)}
                  className={cn(
                    "hit h-11 flex-1 rounded-full border text-base font-medium transition-[transform,background-color] active:scale-[0.98]",
                    c === "yes" && full && "flex-[2]",
                    cur === c ? "border-accent bg-accent text-white" : c === "yes" ? "border-accent text-accent" : "border-line text-ink-2",
                  )}
                >
                  {c === "yes" && full ? "Join waitlist" : label}
                </button>
              ))}
            </div>
          </div>
        );
      })}
      {more > 0 && (
        <button type="button" onClick={() => setExpanded(true)} className="flex min-h-11 w-full items-center font-medium text-accent active:opacity-60">
          +{more} more
        </button>
      )}
    </section>
  );
}
