// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { addDays, dayOfMonth, dayShort, weekdayShort, weekStart } from "../../lib/time.ts";

// The day a new shift starts on while a week is on screen: that week's first school day, but never one already gone by.
// This week it is today, or Monday when today is a Saturday or Sunday; a later week starts on its Monday; a past week falls to the next school day.
export function firstSchoolDay(weekStart: string, today: string): string {
  let day = weekStart > today ? weekStart : today;
  while (["Sat", "Sun"].includes(weekdayShort(day))) day = addDays(day, 1);
  return day;
}

// "Dec 14 – 20, 2026"; the year stays in the label, and a week that crosses New Year names both.
export function weekLabel(start: string): string {
  const end = addDays(start, 6);
  const [, m1] = dayShort(start).split(" ");
  const [, m2] = dayShort(end).split(" ");
  const [y1, y2] = [start.slice(0, 4), end.slice(0, 4)];
  if (y1 !== y2) return `${m1} ${dayOfMonth(start)}, ${y1} – ${m2} ${dayOfMonth(end)}, ${y2}`;
  return `${m1} ${dayOfMonth(start)} – ${m1 === m2 ? "" : `${m2} `}${dayOfMonth(end)}, ${y2}`;
}

// The Monday of the first week after this one that has a shift, or null when nothing is scheduled ahead.
export function nextShiftWeek(shiftDates: string[], start: string): string | null {
  const after = addDays(start, 7);
  const next = shiftDates.filter((d) => d >= after).sort()[0];
  return next ? weekStart(next) : null;
}
