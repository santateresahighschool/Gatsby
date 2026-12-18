"use client";

import { createContext, useContext, useMemo } from "react";
import { dayLabel, isLive, isPast, nowIn } from "./time";

const ClockContext = createContext<string | null>(null);

// The school's timezone for everything under it. Layouts read it from the school row once.
export function SchoolClockProvider({ tz, children }: { tz: string; children: React.ReactNode }) {
  return <ClockContext.Provider value={tz}>{children}</ClockContext.Provider>;
}

// School-clock helpers bound to the school's zone; `now()` is read fresh on every call.
export function useSchoolClock() {
  const tz = useContext(ClockContext);
  if (!tz) throw new Error("school_clock_missing");
  return useMemo(
    () => ({
      tz,
      now: () => nowIn(tz),
      isPast: (date: string, end: string) => isPast(date, end, tz),
      isLive: (date: string, start: string, end: string) => isLive(date, start, end, tz),
      dayLabel: (date: string) => dayLabel(date, tz),
    }),
    [tz],
  );
}
