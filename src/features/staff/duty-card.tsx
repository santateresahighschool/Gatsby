"use client";

import type { Duty } from "@/db/duties";
import { Button } from "@/ui/button";
import { Glyph } from "@/ui/glyph";
import { cn } from "@/lib/cn";
import { useSchoolClock } from "@/lib/school-clock";
import { range } from "@/lib/time";

// The one duty that matters most: the next one, with its place and time and the way out.
export function NextCard({ d, onDrop, onOpen }: { d: Duty; onDrop: () => void; onOpen: () => void }) {
  const sc = useSchoolClock();
  return (
    <section className="mt-4 rounded-sheet bg-panel px-5 pt-4 pb-5">
      <button onClick={onOpen} className="block w-full text-left active:opacity-60">
        <p className="font-medium text-ink-3">{sc.dayLabel(d.date)}</p>
        <h2 className="display mt-2 text-[22px] leading-[30px]">{d.role}</h2>
        {d.title !== d.role && <p className="text-ink-2">{d.title}</p>}
        <p className="num mt-3 text-[17px] font-medium">{range(d.start, d.end)}</p>
        <p className="text-ink-2">
          {d.location}
          {d.paid && " · Paid"}
        </p>
      </button>
      <Button size="md" variant="outline" className="mt-4 h-11 rounded-full px-5 text-[15px]" onClick={onDrop}>
        Drop
      </Button>
    </section>
  );
}

export function DutyRow({ d, selected, onOpen }: { d: Duty; selected: boolean; onOpen: () => void }) {
  const wait = d.slot === "waitlist";
  return (
    <button
      data-row={d.id}
      onClick={onOpen}
      className={cn("-mx-3 flex min-h-16 w-[calc(100%+24px)] items-center gap-3 rounded-control px-3 text-left active:opacity-60", selected && "bg-panel")}
    >
      <Glyph state={wait ? "waitlist" : "mine"} size={18} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">
          {d.role}
          {d.paid && <span className="font-normal text-ink-3"> · Paid</span>}
        </span>
        <span className="num block truncate text-ink-2">
          {range(d.start, d.end)} · {d.location}
        </span>
      </span>
      {wait && <span className="shrink-0 font-medium text-warn">Waitlist</span>}
    </button>
  );
}
