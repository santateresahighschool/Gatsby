"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { Button } from "@/ui/button";
import { cn } from "@/lib/cn";
import { useSchoolClock } from "@/lib/school-clock";
import { range } from "@/lib/time";
import type { Placed } from "./layout";
import type { Tally } from "./tally";

const SWIPE = 56;

// A flick left or right that is mostly horizontal steps the week; a vertical scroll never trips it.
function useWeekSwipe(step: (n: 1 | -1) => void) {
  const live = useRef(step);
  useEffect(() => {
    live.current = step;
  });
  const from = useRef<{ x: number; y: number } | null>(null);
  return {
    onTouchStart: (e: React.TouchEvent) => {
      from.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
    },
    onTouchEnd: (e: React.TouchEvent) => {
      const s = from.current;
      from.current = null;
      if (!s) return;
      const dx = e.changedTouches[0].clientX - s.x;
      const dy = e.changedTouches[0].clientY - s.y;
      if (Math.abs(dx) >= SWIPE && Math.abs(dx) > Math.abs(dy) * 1.5) live.current(dx < 0 ? 1 : -1);
    },
  };
}

// Phones and small tablets get the week as a list of days with shifts, since seven columns do not fit. Swipe left for next week, right for last.
export function Agenda({ weekKey, days, byDay, tally, step, onNew, next, onOpen }: { onOpen: (id: string) => void; weekKey: string; days: string[]; byDay: Placed[][]; tally: Map<string, Tally>; step: (n: 1 | -1) => void; onNew: () => void; next?: { label: string; go: () => void } | null }) {
  const sc = useSchoolClock();
  const today = sc.now().date;
  const empty = byDay.every((d) => d.length === 0);
  const swipe = useWeekSwipe(step);
  const todayRef = useRef<HTMLElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  // Landing on a week that holds today puts today's day at the top, so the live shift is never below the fold.
  useEffect(() => {
    const el = todayRef.current;
    const box = scroller.current;
    if (el && box) box.scrollTop = el.offsetTop;
  }, [weekKey]);

  return (
    <div ref={scroller} {...swipe} className="scroll-y relative min-h-0 flex-1 pb-6 min-[900px]:hidden">
      <div key={weekKey} className="enter-fade min-h-full">
        {empty && (
          <div className="flex flex-col items-start gap-4 px-4 py-6">
            <p className="text-[16px] text-ink-3">No shifts this week.</p>
            {next && (
              <button type="button" onClick={next.go} className="flex min-h-11 items-center text-[16px] font-medium text-accent">
                Next: {next.label}
              </button>
            )}
            <Button variant="primary" size="pill" onClick={onNew} className="w-auto">
              New shift
            </Button>
          </div>
        )}
        {days.map((d, i) =>
          byDay[i].length === 0 ? null : (
            <section key={d} ref={d === today ? todayRef : undefined}>
              <h2 className={cn("flex h-11 items-center bg-panel px-4 text-[14px] font-medium", d === today ? "text-accent" : d < today ? "text-ink-3" : "text-ink-2")}>{sc.dayLabel(d)}</h2>
              {byDay[i].map(({ shift }) => {
                const live = sc.isLive(shift.date, shift.start, shift.end);
                const past = sc.isPast(shift.date, shift.end);
                const t = tally.get(shift.id) ?? { done: 0, review: 0 };
                return (
                  <Link
                    key={shift.id}
                    href={`/teacher/signups?shift=${shift.id}&view=all`}
                    onClick={(e) => {
                      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                      e.preventDefault();
                      onOpen(shift.id);
                    }}
                    className={cn("flex min-h-16 items-center justify-between gap-4 border-b border-line/70 px-4 py-2.5 active:bg-panel", live && "bg-wash", (past || shift.cancelled) && "text-ink-3")}
                  >
                    <span className="min-w-0">
                      <span className={cn("block truncate text-[16px] font-medium", live && "text-accent", shift.cancelled && "line-through")}>{shift.title}</span>
                      <span className="num block truncate text-[14px] text-ink-3">{range(shift.start, shift.end)}</span>
                    </span>
                    <span className="num flex shrink-0 items-center gap-1 text-[14px] text-ink-3">
                      {shift.cancelled ? (
                        "Cancelled"
                      ) : !past ? (
                        <>
                          {shift.filled}/{shift.capacity}
                        </>
                      ) : t.review > 0 ? (
                        <span className="text-ink-2">{t.review} to review</span>
                      ) : (
                        <>
                          <Check size={14} strokeWidth={1.5} aria-hidden />
                          {t.done} done
                        </>
                      )}
                    </span>
                  </Link>
                );
              })}
            </section>
          ),
        )}
      </div>
    </div>
  );
}
