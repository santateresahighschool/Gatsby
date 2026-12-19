export type ReminderKind = "24h" | "2h";

const HOUR = 3_600_000;

// Which reminder a signup is due for right now, if any. The sender runs hourly, so
// each window is at least an hour wide. Someone who signed up inside the last 24
// hours already knows, so they only get the 2 hour reminder.
export function dueKind(startsAt: Date, signedUpAt: Date, now: Date): ReminderKind | null {
  const until = startsAt.getTime() - now.getTime();
  if (until <= 0) return null;
  if (until <= 2 * HOUR) return "2h";
  if (until <= 24 * HOUR && signedUpAt.getTime() <= startsAt.getTime() - 24 * HOUR) return "24h";
  return null;
}

// The sender runs hourly, so a 2 hour reminder can be 2 hours out or 5 minutes out. Say the real wait, to the nearest 5 minutes.
function untilText(ms: number) {
  const mins = Math.max(5, Math.round(ms / 300_000) * 5);
  if (mins >= 120) return "in 2 hours";
  if (mins === 60) return "in 1 hour";
  return `in ${mins} min`;
}

// Pushes wait out of the night: before 7 AM and from 9 PM, school time. Held reminders are not claimed, so the next hourly run sends them if still due.
export function isQuietHour(now: Date, tz: string) {
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", hourCycle: "h23" }).format(now));
  return hour < 7 || hour >= 21;
}

export function reminderText(kind: ReminderKind, title: string, startsAt: Date, now: Date, tz: string, location?: string) {
  const day = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(d);
  const time = new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" }).format(startsAt);
  const when = kind === "2h" ? untilText(startsAt.getTime() - now.getTime()) : day(startsAt) === day(now) ? "today" : "tomorrow";
  return { title: `${title} ${when}`, body: [time, location].filter(Boolean).join(" · ") };
}

// Where a reminder tap lands: the shift it is about, opened on the Shifts tab (the page ignores an id that is no longer open).
export const reminderUrl = (shiftId: string) => `/shifts?open=${encodeURIComponent(shiftId)}`;
