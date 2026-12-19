// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { addDays, dayShort, weekdayShort } from "../../lib/time.ts";

export type Series = "none" | "weekly" | "tuth";

const WEEKLY = 4;
const TUTH = 6;

// The dates a series makes, first date included. Every Tue and Thu runs on the next 28 days and stops at six.
export function expand(date: string, series: Series): string[] {
  if (series === "none") return [date];
  if (series === "weekly") return Array.from({ length: WEEKLY }, (_, i) => addDays(date, i * 7));
  const out: string[] = [];
  for (let i = 0; i < 28 && out.length < TUTH; i++) {
    const day = addDays(date, i);
    if (["Tue", "Thu"].includes(weekdayShort(day))) out.push(day);
  }
  return out;
}

export const SERIES: { id: Series; label: string }[] = [
  { id: "none", label: "Does not repeat" },
  { id: "weekly", label: `Weekly, ${WEEKLY} shifts` },
  { id: "tuth", label: `Tue and Thu, ${TUTH} shifts` },
];

// "Dec 24" for one date; "Dec 24, 29, 31 and 3 more" for a run, naming the month only when it changes.
function monthDay(date: string, prev?: string) {
  const [, m, d] = dayShort(date).split(" ");
  const pm = prev ? dayShort(prev).split(" ")[1] : "";
  return m === pm ? d : `${m} ${d}`;
}

export function preview(dates: string[], shown = 3): string {
  const head = dates.slice(0, shown);
  const list = head.map((d, i) => monthDay(d, head[i - 1])).join(", ");
  const more = dates.length - head.length;
  return more > 0 ? `${list} and ${more} more` : list;
}

// "Dec 24 to Jan 12" for the toast of a series.
export function span(dates: string[]): string {
  return `${monthDay(dates[0])} to ${monthDay(dates[dates.length - 1])}`;
}

// One line for the toast after a save, naming the days the school is closed or runs short; null when there are none.
export function headsUp(noSchool: string[], minimum: string[]): string | null {
  const parts: string[] = [];
  if (noSchool.length) parts.push(`${noSchool.map(dayShort).join(", ")} ${noSchool.length === 1 ? "is a no-school day" : "are no-school days"}`);
  if (minimum.length) parts.push(`${minimum.map(dayShort).join(", ")} ${minimum.length === 1 ? "is a minimum day" : "are minimum days"}`);
  return parts.length ? `Heads up: ${parts.join("; ")}.` : null;
}
