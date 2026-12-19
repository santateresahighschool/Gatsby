import { getMyHours, getMySignups, getTimezone, getUpcomingShifts } from "@/db";
import { HoursView } from "@/features/student/hours-view";
import { dayHeading } from "@/features/student/fmt";
import { clock, isPast } from "@/lib/time";

export const metadata = { title: "Hours" };

export default async function Page() {
  const [mine, shifts, signups, tz] = await Promise.all([getMyHours(), getUpcomingShifts(), getMySignups(), getTimezone()]);
  const upcoming = shifts.filter((s) => !isPast(s.date, s.end, tz)).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  const taken = new Map(signups.map((m) => [m.shiftId, m.slot]));
  // The next shift they are in, else (for a student with no hours yet) the next one with a spot.
  const pick = upcoming.find((s) => taken.get(s.id) === "confirmed") ?? (mine.total === 0 ? upcoming.find((s) => !taken.has(s.id) && s.capacity - s.filled > 0) : undefined);
  const next = pick && { id: pick.id, title: pick.title, when: `${dayHeading(pick.date, tz)} ${clock(pick.start, true)}`, mine: taken.get(pick.id) === "confirmed" };
  return <HoursView {...mine} next={next ?? null} />;
}
