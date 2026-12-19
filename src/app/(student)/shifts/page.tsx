import { getMyAssignments, getMySignups, getTimezone, getUpcomingShifts, getViewer } from "@/db";
import { ShiftsView } from "@/features/student/shifts-view";
import { isGone } from "@/features/student/open-param";
import { forGrade } from "@/features/student/shift-facts";
import { isPast } from "@/lib/time";

export const metadata = { title: "Shifts" };

export default async function Page({ searchParams }: { searchParams: Promise<{ open?: string }> }) {
  const [shifts, mine, { open }, tz, asked, viewer] = await Promise.all([getUpcomingShifts({ keepCancelled: true }), getMySignups(), searchParams, getTimezone(), getMyAssignments().catch(() => []), getViewer()]);
  const map = Object.fromEntries(
    mine.map((m) => [m.shiftId, { id: m.id, slot: m.slot, position: m.waitlistPosition }]),
  );
  // Shifts for another grade would only fail after Sign up, so they are not listed; a cancelled one stays only where the student already has a place on it.
  const upcoming = forGrade(shifts.filter((s) => !isPast(s.date, s.end, tz) && (!s.cancelled || map[s.id])), viewer.grade, map);
  return <ShiftsView shifts={upcoming} mine={map} openId={upcoming.some((s) => s.id === open) ? open : undefined} gone={isGone(open, upcoming.map((s) => s.id))} asked={asked} />;
}
