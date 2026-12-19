import { addDays, dayShort, minutes, nowIn } from "@/lib/time";

// Student-local until the shared formatter in src/lib/format.ts lands; swap the import then.
export function fmtHours(n: number) {
  return (Math.round(n * 10) / 10).toFixed(1);
}

// Phone sheets sit flush to the bottom edge with only the top corners rounded.
export const FLUSH_SHEET =
  "inset-x-0 bottom-[var(--kb,0px)] max-w-none rounded-t-[12px] rounded-b-none pb-[calc(env(safe-area-inset-bottom)+16px)]";

// Day heading on the shifts list: today and tomorrow in words, every other day by weekday and date.
export function dayHeading(date: string, tz: string) {
  const today = nowIn(tz).date;
  return date === today ? "Today" : date === addDays(today, 1) ? "Tomorrow" : dayShort(date);
}

// The day in a shift's own detail: today and tomorrow in words, with the date after tomorrow so it is still findable.
export function whenDay(date: string, tz: string) {
  const today = nowIn(tz).date;
  return date === today ? "Today" : date === addDays(today, 1) ? `Tomorrow, ${dayShort(date)}` : dayShort(date);
}

// A shift's length in the words a student says it: "2 h", "1 h 15 min", "45 min".
export function lengthLabel(start: string, end: string) {
  const m = minutes(end) - minutes(start);
  const h = Math.floor(m / 60);
  return [h && `${h} h`, m % 60 && `${m % 60} min`].filter(Boolean).join(" ") || "0 min";
}
