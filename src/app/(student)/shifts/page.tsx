import { getMyAssignments, getMySignups, getTimezone, getUpcomingShifts, getViewer } from "@/db";
import { ShiftsView } from "@/features/student/shifts-view";
import { forGrade } from "@/features/student/shift-facts";
import { isPast } from "@/lib/time";

export const metadata = { title: "Shifts" };

export default async function Page({ searchParams }: { searchParams: Promise<{ open?: string }> }) {
  const [shifts, mine, { open }, tz, asked, viewer] = await Promise.all([getUpcomingShifts(), getMySignups(), searchParams, getTimezone(), getMyAssignments().catch(() => []), getViewer()]);
  const map = Object.fromEntries(
    mine.map((m) => [m.shiftId, { id: m.id, slot: m.slot, position: m.waitlistPosition }]),
  );
  // Shifts for another grade would only fail after Sign up, so they are not listed.
  const upcoming = forGrade(shifts.filter((s) => !isPast(s.date, s.end, tz)), viewer.grade, map);
  return <ShiftsView shifts={upcoming} mine={map} openId={upcoming.some((s) => s.id === open) ? open : undefined} asked={asked} />;
}
