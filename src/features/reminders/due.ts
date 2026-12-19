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

export function reminderText(kind: ReminderKind, title: string, startsAt: Date, now: Date, tz: string, location?: string) {
  const day = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(d);
  const time = new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" }).format(startsAt);
  const when = kind === "2h" ? "in 2 hours" : day(startsAt) === day(now) ? "today" : "tomorrow";
  return { title: `${title} ${when}`, body: [time, location].filter(Boolean).join(" · ") };
}

// Where a reminder tap lands: the shift it is about, opened on the Shifts tab (the page ignores an id that is no longer open).
export const reminderUrl = (shiftId: string) => `/shifts?open=${encodeURIComponent(shiftId)}`;
