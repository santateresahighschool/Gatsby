"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ShiftWithCounts } from "@/db/types";
import { Button } from "@/ui/button";
import { cn } from "@/lib/cn";
import { useSchoolClock } from "@/lib/school-clock";
import { addDays, dayOfMonth, dayShort, minutes, range, weekStart, weekdayShort } from "@/lib/time";
import { ViewHeader } from "@/features/teacher/header";
import { useTeacher } from "@/features/teacher/store";
import { Tip } from "@/features/teacher/tip";

const FIRST = 7;
const LAST = 21;
const HOUR = 52;
const TOP = FIRST * 60;
const BOTTOM = LAST * 60;
// The grid starts on the 7 AM line (the header's rule), whose label sits in the header; 8px of quiet below the 9 PM line gives that label room.
const PAD = 8;
const HEIGHT = (LAST - FIRST) * HOUR + PAD;
const COLS = "grid grid-cols-[56px_repeat(7,minmax(0,1fr))]";

const px = (m: number) => ((m - TOP) / 60) * HOUR;
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const hourLabel = (h: number) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "AM" : "PM"}`;

function weekLabel(start: string) {
  const end = addDays(start, 6);
  const [, m1] = dayShort(start).split(" ");
  const [, m2] = dayShort(end).split(" ");
  return `${m1} ${dayOfMonth(start)} – ${m1 === m2 ? "" : `${m2} `}${dayOfMonth(end)}`;
}

type Placed = { shift: ShiftWithCounts; lane: number; lanes: number };

// Overlapping shifts split the column into side-by-side lanes.
function layout(day: ShiftWithCounts[]): Placed[] {
  const out: Placed[] = [];
  let group: { shift: ShiftWithCounts; lane: number }[] = [];
  let groupEnd = 0;
  const flush = () => {
    const lanes = Math.max(0, ...group.map((g) => g.lane + 1));
    group.forEach((g) => out.push({ ...g, lanes }));
    group = [];
  };
  for (const shift of day) {
    const s = minutes(shift.start);
    if (group.length && s >= groupEnd) flush();
    const taken = new Set(group.filter((g) => minutes(g.shift.end) > s).map((g) => g.lane));
    let lane = 0;
    while (taken.has(lane)) lane++;
    group.push({ shift, lane });
    groupEnd = Math.max(groupEnd, minutes(shift.end));
  }
  flush();
  return out;
}

export function CalendarView() {
  const { shifts, openCreate } = useTeacher();
  const sc = useSchoolClock();
  const [start, setStart] = useState(() => weekStart(sc.now().date));
  const [hover, setHover] = useState<{ day: string; min: number } | null>(null);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(start, i)), [start]);
  const byDay = useMemo(
    () => days.map((d) => layout(shifts.filter((s) => s.date === d))),
    [days, shifts],
  );
  const now = sc.now();
  const nowMin = minutes(now.time);

  function slotAt(e: React.MouseEvent<HTMLDivElement>) {
    const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
    return Math.min(BOTTOM - 30, TOP + Math.max(0, Math.floor(y / (HOUR / 2))) * 30);
  }

  return (
    <>
      <ViewHeader
        crumbs={["Calendar", weekLabel(start)]}
        switcher={
          <div className="flex items-center gap-0.5">
            <Tip label="Previous week">
              <Button aria-label="Previous week" onClick={() => setStart((s) => addDays(s, -7))} className="w-7 px-0 max-[899px]:h-11 max-[899px]:w-11">
                <ChevronLeft size={15} strokeWidth={1.5} />
              </Button>
            </Tip>
            <Tip label="This week">
              <Button onClick={() => setStart(weekStart(now.date))} className="max-[899px]:h-11 max-[899px]:px-3 max-[899px]:text-[15px]">Today</Button>
            </Tip>
            <Tip label="Next week">
              <Button aria-label="Next week" onClick={() => setStart((s) => addDays(s, 7))} className="w-7 px-0 max-[899px]:h-11 max-[899px]:w-11">
                <ChevronRight size={15} strokeWidth={1.5} />
              </Button>
            </Tip>
          </div>
        }
      />
      <div className="scroll-y min-h-0 flex-1 max-[899px]:hidden">
        <div className={cn(COLS, "sticky top-0 z-20 border-b border-line bg-bg")}>
          <div className="relative">
            <span className="num absolute right-2 -bottom-2 h-[15px] text-[11px] leading-[15px] text-ink-3">{hourLabel(FIRST)}</span>
          </div>
          {days.map((d) => (
            <div key={d} className="flex h-10 items-center justify-center gap-1.5 border-l border-transparent text-[12px]">
              <span className={d === now.date ? "font-medium text-accent" : "text-ink-2"}>{weekdayShort(d)}</span>
              <span
                className={cn(
                  "num grid size-6 place-items-center rounded-full text-[12px] font-medium",
                  d === now.date ? "bg-accent text-white" : "text-ink",
                )}
              >
                {dayOfMonth(d)}
              </span>
            </div>
          ))}
        </div>
        <div className={cn(COLS, "-mt-px")} style={{ height: HEIGHT }}>
          <div className="relative">
            {Array.from({ length: LAST - FIRST }, (_, i) => (
              <span
                key={i}
                className="num absolute right-2 h-[15px] text-[11px] leading-[15px] text-ink-3"
                style={{ top: px((FIRST + i + 1) * 60) - 7 }}
              >
                {hourLabel(FIRST + i + 1)}
              </span>
            ))}
          </div>
          {days.map((d, i) => (
            <div
              key={d}
              className="relative cursor-default border-l border-line/60"
              style={{
                backgroundImage: "linear-gradient(to bottom, var(--line) 1px, transparent 1px)",
                backgroundSize: `100% ${HOUR}px`,
              }}
              onMouseMove={(e) => {
                const onBlock = (e.target as HTMLElement).closest("a");
                setHover(onBlock ? null : { day: d, min: slotAt(e) });
              }}
              onMouseLeave={() => setHover(null)}
              onClick={(e) => {
                if ((e.target as HTMLElement).closest("a")) return;
                const s = slotAt(e);
                openCreate({ date: d, start: hhmm(s), end: hhmm(s + 60) });
              }}
            >
              {hover?.day === d && (
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 bg-panel"
                  style={{ top: px(hover.min), height: HOUR / 2 }}
                />
              )}
              {byDay[i].map(({ shift, lane, lanes }) => (
                <Block key={shift.id} shift={shift} lane={lane} lanes={lanes} />
              ))}
              {d === now.date && nowMin >= TOP && nowMin <= BOTTOM && (
                <div aria-hidden className="pointer-events-none absolute inset-x-0 z-10 h-px bg-accent" style={{ top: px(nowMin) }}>
                  <span className="absolute -top-[3px] -left-[4px] size-[7px] rounded-full bg-accent" />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      <Agenda days={days} byDay={byDay} />
    </>
  );
}

// Phones and small tablets get the week as a list of days with shifts, since seven columns do not fit.
function Agenda({ days, byDay }: { days: string[]; byDay: Placed[][] }) {
  const sc = useSchoolClock();
  const today = sc.now().date;
  const empty = byDay.every((d) => d.length === 0);
  return (
    <div className="scroll-y min-h-0 flex-1 pb-6 min-[900px]:hidden">
      {empty && <p className="px-4 py-6 text-[16px] text-ink-3">No shifts this week.</p>}
      {days.map((d, i) =>
        byDay[i].length === 0 ? null : (
          <section key={d}>
            <h2 className={cn("flex h-11 items-center bg-panel px-4 text-[14px] font-medium", d === today ? "text-accent" : "text-ink-2")}>{sc.dayLabel(d)}</h2>
            {byDay[i].map(({ shift }) => {
              const live = sc.isLive(shift.date, shift.start, shift.end);
              return (
                <Link
                  key={shift.id}
                  href={`/teacher/signups?shift=${shift.id}&view=all`}
                  className={cn("flex min-h-16 items-center justify-between gap-4 border-b border-line/70 px-4 py-2.5 active:bg-panel", live && "bg-wash", sc.isPast(shift.date, shift.end) && "text-ink-3")}
                >
                  <span className="min-w-0">
                    <span className={cn("block truncate text-[16px] font-medium", live && "text-accent")}>{shift.title}</span>
                    <span className="num block truncate text-[14px] text-ink-3">{range(shift.start, shift.end)}</span>
                  </span>
                  <span className="num shrink-0 text-[14px] text-ink-3">
                    {shift.filled}/{shift.capacity}
                  </span>
                </Link>
              );
            })}
          </section>
        ),
      )}
    </div>
  );
}

function Block({ shift, lane, lanes }: { shift: ShiftWithCounts; lane: number; lanes: number }) {
  const sc = useSchoolClock();
  const top = px(Math.max(TOP, minutes(shift.start)));
  const bottom = px(Math.min(BOTTOM, minutes(shift.end)));
  const live = sc.isLive(shift.date, shift.start, shift.end);
  const done = sc.isPast(shift.date, shift.end);
  return (
    <Link
      href={`/teacher/signups?shift=${shift.id}&view=all`}
      className={cn(
        "absolute z-[1] flex flex-col overflow-hidden rounded-[4px] border-r border-bg px-2 py-1 text-[12px] leading-4 transition-colors",
        live ? "bg-wash" : "bg-panel hover:bg-hover",
        done && "text-ink-3",
      )}
      style={{
        top,
        height: Math.max(20, bottom - top - 1),
        left: `${(lane / lanes) * 100}%`,
        width: `${100 / lanes}%`,
      }}
    >
      <span className={cn("truncate font-medium", live && "text-accent")}>{shift.title}</span>
      <span className="num truncate text-ink-3">
        {range(shift.start, shift.end)} · {shift.filled}/{shift.capacity}
      </span>
    </Link>
  );
}
