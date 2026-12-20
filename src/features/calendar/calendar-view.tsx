"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { CalendarDays, Check, ChevronLeft, ChevronRight } from "lucide-react";
import type { ShiftWithCounts } from "@/db/types";
import { Button } from "@/ui/button";
import { cn } from "@/lib/cn";
import { useSchoolClock } from "@/lib/school-clock";
import { addDays, dayOfMonth, minutes, range, weekStart, weekdayShort } from "@/lib/time";
import { ViewHeader } from "@/features/teacher/header";
import { useTeacher } from "@/features/teacher/store";
import { Tip } from "@/features/teacher/tip";
import { useQueryState } from "@/features/teacher/use-query-state";
import { useHotkeys } from "@/features/teacher/use-hotkeys";
import { Agenda } from "./agenda";
import { EditShift } from "./edit-shift";
import { HOLD, SLOP, dragSpan, holdSpan, minuteAt, type Drag } from "./drag";
import { layout } from "./layout";
import { tallyByShift, type Tally } from "./tally";
import { firstSchoolDay, nextShiftWeek, weekLabel } from "./week-default";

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
const length = (m: number) => (m < 60 ? `${m} min` : m % 60 === 0 ? `${m / 60} h` : `${Math.floor(m / 60)} h ${m % 60} min`);
const hourLabel = (h: number) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "AM" : "PM"}`;

export function CalendarView() {
  const { shifts, signups, openCreate, setCreateDate } = useTeacher();
  const sc = useSchoolClock();
  // The week lives in ?week= so opening a shift and coming back lands on the same week; this week is the bare URL.
  const [weekParam, setWeek] = useQueryState("week", weekStart(sc.now().date));
  const start = /^\d{4}-\d{2}-\d{2}$/.test(weekParam) ? weekStart(weekParam) : weekStart(sc.now().date);
  const tally = useMemo(() => tallyByShift(signups), [signups]);
  const [hover, setHover] = useState<{ day: string; min: number } | null>(null);
  // Pressing on an empty part of a day and dragging sizes a new shift; `press` holds where it began, `sized` is the live span.
  // A finger needs a short hold first (`held`), so a swipe on an empty day still scrolls; a mouse is held at once.
  const press = useRef<{ day: string; y: number; min: number; moved: boolean; held: boolean; timer?: ReturnType<typeof setTimeout> } | null>(null);
  const [sized, setSized] = useState<(Drag & { day: string }) | null>(null);
  const justDragged = useRef(false);
  // Tapping a shift opens its edit sheet; a modified click still follows the link to the roster.
  const [editId, setEditId] = useState<string | null>(null);
  const editing = shifts.find((s) => s.id === editId) ?? null;
  const open = (id: string) => setEditId(id);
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
  const empty = byDay.every((d) => d.length === 0);
  const nextWeek = useMemo(() => (empty ? nextShiftWeek(shifts.map((s) => s.date), start) : null), [empty, shifts, start]);
  const jump = useRef<HTMLInputElement>(null);
  // Reads the URL, not the render, so two quick presses before a repaint still move two weeks.
  const step = (n: 1 | -1) => {
    const cur = new URLSearchParams(window.location.search).get("week");
    setWeek(addDays(cur && /^\d{4}-\d{2}-\d{2}$/.test(cur) ? weekStart(cur) : weekStart(now.date), n * 7));
  };
  // Once a finger has held on an empty day, its moves size the shift instead of scrolling; React's touchmove is passive, so this one is native.
  useEffect(() => {
    const el = grid.current;
    const hold = (e: TouchEvent) => press.current?.held && e.cancelable && e.preventDefault();
    el?.addEventListener("touchmove", hold, { passive: false });
    return () => el?.removeEventListener("touchmove", hold);
  }, []);
  // New shift (the plus, C, the palette) opens on the week being looked at, not on today.
  const newDate = firstSchoolDay(start, now.date);
  useEffect(() => {
    setCreateDate(newDate);
    return () => setCreateDate(null);
  }, [newDate, setCreateDate]);
  useHotkeys({ q: () => step(-1), e: () => step(1), arrowleft: () => step(-1), arrowright: () => step(1) });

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
        switcher={
          <div className="flex items-center gap-0.5">
            <Tip label="Previous week" k="Q">
              <Button aria-label="Previous week" onClick={() => step(-1)} className="w-7 px-0 max-[899px]:size-11">
                <ChevronLeft size={15} strokeWidth={1.5} />
              </Button>
            </Tip>
            {!thisWeek && (
              <Tip label="This week">
                <Button onClick={() => setWeek(null)} className="max-[899px]:h-11 max-[899px]:px-3 max-[899px]:text-[15px]">Today</Button>
              </Tip>
            )}
            <Tip label="Jump to date">
              <span className="relative">
                <Button aria-label="Jump to date" onClick={() => jump.current?.showPicker()} className="w-7 px-0 max-[899px]:size-11">
                  <CalendarDays size={15} strokeWidth={1.5} />
                </Button>
                <input
                  ref={jump}
                  type="date"
                  tabIndex={-1}
                  aria-hidden
                  value={start}
                  onChange={(e) => e.target.value && setWeek(weekStart(e.target.value))}
                  className="pointer-events-none absolute inset-0 size-full opacity-0"
                />
              </span>
            </Tip>
            <Tip label="Next week" k="E">
              <Button aria-label="Next week" onClick={() => step(1)} className="w-7 px-0 max-[899px]:size-11">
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
        {empty && (
          // Zero height, so the grid under it does not move; the note floats at the top of whatever part of the week is on screen.
          <div className="sticky top-10 z-10 h-0">
            <p className="absolute left-1/2 top-2 flex w-fit -translate-x-1/2 items-center gap-2 rounded-control bg-panel px-3 py-1.5 text-[13px] text-ink-2">
              No shifts this week
              {nextWeek && (
                <button type="button" onClick={() => setWeek(nextWeek)} className="font-medium text-accent hover:underline">
                  Next: {weekLabel(nextWeek)}
                </button>
              )}
            </p>
          </div>
        )}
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
              className="relative cursor-default select-none border-l border-line/60 [-webkit-touch-callout:none]"
              style={{
                backgroundImage: "linear-gradient(to bottom, var(--line) 1px, transparent 1px)",
                backgroundSize: `100% ${HOUR}px`,
              }}
              onPointerDown={(e) => {
                if (e.button !== 0 || (e.target as HTMLElement).closest("a")) return;
                const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
                const p = { day: d, y, min: minuteAt(y, TOP, HOUR), moved: false, held: e.pointerType !== "touch" } as NonNullable<typeof press.current>;
                press.current = p;
                if (p.held) return void e.currentTarget.setPointerCapture(e.pointerId);
                p.timer = setTimeout(() => {
                  p.held = true;
                  navigator.vibrate?.(10);
                  setSized({ day: d, ...holdSpan(p.min, TOP, BOTTOM) });
                }, HOLD);
              }}
              onPointerMove={(e) => {
                const p = press.current;
                if (!p) {
                  setHover((e.target as HTMLElement).closest("a") ? null : { day: d, min: slotAt(e) });
                  return;
                }
                const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
                if (!p.moved && Math.abs(y - p.y) < SLOP) return;
                if (!p.held) {
                  // Moved before the hold: the finger is scrolling.
                  clearTimeout(p.timer);
                  press.current = null;
                  return;
                }
                p.moved = true;
                setHover(null);
                setSized({ day: d, ...dragSpan(p.min, minuteAt(y, TOP, HOUR), TOP, BOTTOM) });
              }}
              onPointerUp={() => {
                const p = press.current;
                press.current = null;
                clearTimeout(p?.timer);
                // A mouse press that never moved is a click; a held finger opens the shift even without moving.
                if (!p?.held || !sized || (!p.moved && !p.timer)) return setSized(null);
                // The click that follows a drag must not also make the one hour default.
                justDragged.current = true;
                setTimeout(() => (justDragged.current = false), 0);
                openCreate({ date: d, start: hhmm(sized.start), end: hhmm(sized.end) });
                setSized(null);
              }}
              onPointerCancel={() => {
                clearTimeout(press.current?.timer);
                press.current = null;
                setSized(null);
              }}
              onMouseLeave={() => setHover(null)}
              onClick={(e) => {
                if (justDragged.current || (e.target as HTMLElement).closest("a")) return;
                const s = slotAt(e);
                openCreate({ date: d, start: hhmm(s), end: hhmm(s + 60) });
              }}
            >
              {sized?.day === d && (
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 z-[2] rounded-[4px] bg-wash px-1 py-1 text-[11px] leading-4"
                  style={{ top: px(sized.start, span), height: ((sized.end - sized.start) / 60) * HOUR }}
                >
                  <span className="num block w-fit whitespace-nowrap rounded-control bg-accent px-1 text-white">
                    {range(hhmm(sized.start), hhmm(sized.end === 1440 ? 1439 : sized.end))}
                    <br />
                    {length(sized.end - sized.start)}
                  </span>
                </div>
              )}
              {hover?.day === d && (
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 bg-panel"
                  style={{ top: px(hover.min, span), height: HOUR / 2 }}
                />
              )}
              {byDay[i].map(({ shift, lane, lanes }) => (
                <Block key={shift.id} shift={shift} lane={lane} lanes={lanes} span={span} nowMin={nowMin} tally={tally.get(shift.id)} onOpen={open} />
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
      <Agenda onOpen={open} weekKey={start} days={days} byDay={byDay} tally={tally} step={step} onNew={() => openCreate({ date: newDate })} next={nextWeek ? { label: weekLabel(nextWeek), go: () => setWeek(nextWeek) } : null} />
      <EditShift shift={editing} onClose={() => setEditId(null)} />
    </>
  );
}

function Block({ shift, lane, lanes, span, nowMin, tally, onOpen }: { shift: ShiftWithCounts; lane: number; lanes: number; span: Span; nowMin: number; tally?: Tally; onOpen: (id: string) => void }) {
  const sc = useSchoolClock();
  const top = px(minutes(shift.start), span);
  const bottom = px(endMin(shift), span);
  const height = Math.max(20, bottom - top - 1);
  const live = sc.isLive(shift.date, shift.start, shift.end);
  const done = sc.isPast(shift.date, shift.end);
  const nowAt = live ? px(nowMin, span) - top : -1;
  const behind = live && "-mx-2 bg-wash px-2";
  // Three or more side by side leave a sliver: the title stacks and wraps, and the time moves to the hover text.
  const narrow = lanes >= 3;
  const review = done ? (tally?.review ?? 0) : 0;
  const status = shift.cancelled ? "Cancelled" : !done ? `${shift.filled}/${shift.capacity}` : review > 0 ? `${review} to review` : `${tally?.done ?? 0} done`;
  const label = `${shift.title}, ${range(shift.start, shift.end)}, ${status}`;
  const count = shift.cancelled ? (
    narrow ? null : "Cancelled"
  ) : !done ? (
    <>
      {shift.filled}/{shift.capacity}
    </>
  ) : review > 0 ? (
    <span className="font-medium text-accent">{narrow ? review : `${review} to review`}</span>
  ) : (
    <Check size={12} strokeWidth={1.5} aria-hidden className="mt-0.5" />
  );
  return (
    <Link
      href={`/teacher/signups?shift=${shift.id}&view=${review > 0 ? "attention" : "all"}`}
      onClick={(e) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        onOpen(shift.id);
      }}
      title={label}
      aria-label={label}
      className={cn(
        "absolute z-[1] flex flex-col overflow-hidden rounded-[4px] border-r border-bg py-1 text-[12px] leading-4 transition-colors",
        narrow ? "px-1" : "px-2",
        shift.cancelled ? "border border-line bg-bg text-ink-3 hover:bg-hover" : live ? "bg-wash" : done ? "border border-line bg-bg text-ink-2 hover:bg-hover" : "bg-panel hover:bg-hover",
      )}
      style={{
        top,
        height,
        left: `${(lane / lanes) * 100}%`,
        width: `${100 / lanes}%`,
      }}
    >
      {nowAt >= 0 && nowAt < height && <span aria-hidden className="absolute inset-x-0 h-px bg-accent" style={{ top: nowAt }} />}
      <span className={cn("relative flex justify-between gap-1.5", narrow ? "flex-col" : "items-start", behind)}>
        <span className={cn("min-w-0 font-medium", narrow ? "line-clamp-3 break-words" : height >= 56 ? "line-clamp-2" : "truncate", live && "text-accent", shift.cancelled && "line-through")}>{shift.title}</span>
        <span className="num flex shrink-0 items-center gap-1 text-ink-3">{count}</span>
      </span>
      {!narrow && <span className={cn("num relative truncate text-ink-3", behind)}>{range(shift.start, shift.end)}</span>}
    </Link>
  );
}
