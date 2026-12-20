// The "you got a spot" push for a waitlisted student who was promoted (any path stamps signups.promoted_at:
// a cancel, an adviser's promote, a raised capacity). The hourly sender finds the stamp and claims it once.

const HOUR = 3_600_000;

// How long a promotion stays worth announcing. Long enough that a push held back overnight still goes out.
export const PROMOTED_WINDOW = 12 * HOUR;

// A promotion is due when it happened inside the window and the shift has not started. In the quiet hours (see isQuietHour) it is held
// and not claimed, so the next hourly run after 7 AM sends it if the window is still open.
export function promotedDue(promotedAt: string | null, startsAt: Date, now: Date, quiet = false): boolean {
  if (!promotedAt || quiet) return false;
  const at = new Date(promotedAt).getTime();
  return at <= now.getTime() && now.getTime() - at <= PROMOTED_WINDOW && startsAt.getTime() > now.getTime();
}

// "You got a spot: Help desk Fri 3:00 PM", the day and time in school time.
export function promotedText(title: string, startsAt: Date, tz: string, location?: string) {
  const when = new Intl.DateTimeFormat("en-US", { timeZone: tz, weekday: "short", hour: "numeric", minute: "2-digit" }).format(startsAt);
  return { title: `You got a spot: ${title} ${when}`, body: location ?? "" };
}
