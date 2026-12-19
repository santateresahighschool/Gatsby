// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { addDays, weekdayShort } from "../../lib/time.ts";

// The day a new shift starts on while a week is on screen: that week's first school day, but never one already gone by.
// This week it is today, or Monday when today is a Saturday or Sunday; a later week starts on its Monday; a past week falls to the next school day.
export function firstSchoolDay(weekStart: string, today: string): string {
  let day = weekStart > today ? weekStart : today;
  while (["Sat", "Sun"].includes(weekdayShort(day))) day = addDays(day, 1);
  return day;
}
