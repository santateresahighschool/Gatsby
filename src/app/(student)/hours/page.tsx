import { getMyHours, getMySignups, getTimezone, getUpcomingShifts } from "@/db";
import { HoursView } from "@/features/student/hours-view";
import { dayHeading } from "@/features/student/fmt";
import { wantsNextOpen } from "@/features/student/hours-text";
import { clock, isPast, minutes } from "@/lib/time";

export const metadata = { title: "Hours" };

export default async function Page() {
  const [mine, shifts, signups, tz] = await Promise.all([getMyHours(), getUpcomingShifts(), getMySignups(), getTimezone()]);
  const upcoming = shifts.filter((s) => !isPast(s.date, s.end, tz)).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  const taken = new Map(signups.map((m) => [m.shiftId, m.slot]));
  // The next shift they are in, else (for a student still short of the goal) the next one with a spot.
  const pick = upcoming.find((s) => taken.get(s.id) === "confirmed") ?? (wantsNextOpen(mine.total, mine.goal) ? upcoming.find((s) => !taken.has(s.id) && s.capacity - s.filled > 0) : undefined);
  const next = pick && { id: pick.id, title: pick.title, when: `${dayHeading(pick.date, tz)} ${clock(pick.start, true)}`, mine: taken.get(pick.id) === "confirmed" };
  // Length of the shifts they are confirmed for, to show how much of the goal is already booked.
  const booked = upcoming.reduce((n, s) => n + (taken.get(s.id) === "confirmed" ? (minutes(s.end) - minutes(s.start)) / 60 : 0), 0);
  return <HoursView {...mine} next={next ?? null} booked={booked} />;
}
