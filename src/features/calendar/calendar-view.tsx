"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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

// The grid shows 7 AM to 9 PM and grows to take in any shift outside that window, so an early or late shift is never clipped.
const MIN_FIRST = 7;
const MAX_LAST = 21;
const HOUR = 52;
// The grid starts on its first hour line (the header's rule), whose label sits in the header; 8px of quiet below the last line gives that label room.
const PAD = 8;
const COLS = "grid grid-cols-[56px_repeat(7,minmax(0,1fr))]";

// A shift that ends at or before it starts (ending at midnight) runs to the end of the day.
const endMin = (s: ShiftWithCounts) => (minutes(s.end) <= minutes(s.start) ? 1440 : minutes(s.end));

type Span = { first: number; last: number };
const px = (m: number, { first }: Span) => ((m - first * 60) / 60) * HOUR;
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
  const span = useMemo<Span>(() => {
    const all = byDay.flat();
    return {
      first: Math.min(MIN_FIRST, ...all.map((p) => Math.floor(minutes(p.shift.start) / 60))),
      last: Math.max(MAX_LAST, ...all.map((p) => Math.min(24, Math.ceil(endMin(p.shift) / 60)))),
    };
  }, [byDay]);
  const { first: FIRST, last: LAST } = span;
  const TOP = FIRST * 60;
  const BOTTOM = LAST * 60;
  const HEIGHT = (LAST - FIRST) * HOUR + PAD;
  const now = sc.now();
  const nowMin = minutes(now.time);
  const grid = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const thisWeek = start === weekStart(now.date);

  // Open an hour before now, or on the first shift when the clock is outside the grid, so today's work is never below the fold.
  useEffect(() => {
    const firstShift = Math.min(...byDay.flat().map((p) => minutes(p.shift.start)));
    const anchor = nowMin >= TOP && nowMin <= BOTTOM ? nowMin - 60 : firstShift;
    if (grid.current && Number.isFinite(anchor)) grid.current.scrollTop = Math.max(0, px(anchor, span));
    setScrolled((grid.current?.scrollTop ?? 0) > 0);
    // Mount only: moving between weeks keeps the reader's place.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function slotAt(e: React.MouseEvent<HTMLDivElement>) {
    const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
    return Math.min(BOTTOM - 30, TOP + Math.max(0, Math.floor(y / (HOUR / 2))) * 30);
  }

  return (
    <>
      <ViewHeader
        crumbs={["Calendar", weekLabel(start)]}
        switcherTop
        switcher={
          <div className="flex items-center gap-0.5">
            <Tip label="Previous week">
              <Button aria-label="Previous week" onClick={() => setStart((s) => addDays(s, -7))} className="w-7 px-0 max-[899px]:h-11 max-[899px]:w-11">
                <ChevronLeft size={15} strokeWidth={1.5} />
              </Button>
            </Tip>
            {!thisWeek && (
              <Tip label="This week">
                <Button onClick={() => setStart(weekStart(now.date))} className="max-[899px]:h-11 max-[899px]:px-3 max-[899px]:text-[15px] max-[359px]:hidden">Today</Button>
              </Tip>
            )}
            <Tip label="Next week">
              <Button aria-label="Next week" onClick={() => setStart((s) => addDays(s, 7))} className="w-7 px-0 max-[899px]:h-11 max-[899px]:w-11">
                <ChevronRight size={15} strokeWidth={1.5} />
              </Button>
            </Tip>
          </div>
        }
      />
      <div ref={grid} onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 0)} className="scroll-y min-h-0 flex-1 max-[899px]:hidden">
        <div className={cn(COLS, "sticky top-0 z-20 border-b border-line bg-bg")}>
          <div className="relative">
            {!scrolled && <span className="num absolute right-2 -bottom-2 h-[15px] text-[11px] leading-[15px] text-ink-3">{hourLabel(FIRST)}</span>}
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
                style={{ top: px((FIRST + i + 1) * 60, span) - 7 }}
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
                  style={{ top: px(hover.min, span), height: HOUR / 2 }}
                />
              )}
              {byDay[i].map(({ shift, lane, lanes }) => (
                <Block key={shift.id} shift={shift} lane={lane} lanes={lanes} span={span} nowMin={nowMin} />
              ))}
              {d === now.date && nowMin >= TOP && nowMin <= BOTTOM && (
                // The line runs under the blocks, and the live block draws its own behind its text, so no title reads as struck through.
                <>
                  <div aria-hidden className="pointer-events-none absolute inset-x-0 z-0 h-px bg-accent" style={{ top: px(nowMin, span) }} />
                  <span aria-hidden className="pointer-events-none absolute -left-[4px] z-10 size-[7px] rounded-full bg-accent" style={{ top: px(nowMin, span) - 3 }} />
                </>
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

function Block({ shift, lane, lanes, span, nowMin }: { shift: ShiftWithCounts; lane: number; lanes: number; span: Span; nowMin: number }) {
  const sc = useSchoolClock();
  const top = px(minutes(shift.start), span);
  const bottom = px(endMin(shift), span);
  const height = Math.max(20, bottom - top - 1);
  const live = sc.isLive(shift.date, shift.start, shift.end);
  const done = sc.isPast(shift.date, shift.end);
  const nowAt = live ? px(nowMin, span) - top : -1;
  const behind = live && "-mx-2 bg-wash px-2";
  return (
    <Link
      href={`/teacher/signups?shift=${shift.id}&view=all`}
      className={cn(
        "absolute z-[1] flex flex-col overflow-hidden rounded-[4px] border-r border-bg px-2 py-1 text-[12px] leading-4 transition-colors",
        live ? "bg-wash" : done ? "border border-line bg-bg text-ink-2 hover:bg-hover" : "bg-panel hover:bg-hover",
      )}
      style={{
        top,
        height,
        left: `${(lane / lanes) * 100}%`,
        width: `${100 / lanes}%`,
      }}
    >
      {nowAt >= 0 && nowAt < height && <span aria-hidden className="absolute inset-x-0 h-px bg-accent" style={{ top: nowAt }} />}
      <span className={cn("relative flex items-start justify-between gap-1.5", behind)}>
        <span className={cn("font-medium", height >= 56 ? "line-clamp-2" : "truncate", live && "text-accent")}>{shift.title}</span>
        <span className="num shrink-0 text-ink-3">
          {shift.filled}/{shift.capacity}
        </span>
      </span>
      <span className={cn("num relative truncate text-ink-3", behind)}>{range(shift.start, shift.end)}</span>
    </Link>
  );
}
