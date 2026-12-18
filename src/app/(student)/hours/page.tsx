import { getMyHours, getMySignups, getTimezone, getUpcomingShifts } from "@/db";
import { HoursView } from "@/features/student/hours-view";
import { clock, isPast, weekdayShort } from "@/lib/time";

export const metadata = { title: "Hours" };

export default async function Page() {
  const mine = await getMyHours();
  let next = null;
  if (mine.total === 0) {
    const [shifts, signups, tz] = await Promise.all([getUpcomingShifts(), getMySignups(), getTimezone()]);
    const taken = new Set(signups.map((m) => m.shiftId));
    const open = shifts
      .filter((s) => !isPast(s.date, s.end, tz) && !taken.has(s.id) && s.capacity - s.filled > 0)
      .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))[0];
    if (open) next = { id: open.id, title: open.title, when: `${weekdayShort(open.date)} ${clock(open.start, true)}` };
  }
  return <HoursView {...mine} next={next} />;
}
