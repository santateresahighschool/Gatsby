import { getMySignups, getUpcomingShifts } from "@/db";
import { ShiftsView } from "@/features/student/shifts-view";
import { isPast } from "@/lib/time";

export const metadata = { title: "Shifts" };

export default async function Page({ searchParams }: { searchParams: Promise<{ open?: string }> }) {
  const [shifts, mine, { open }] = await Promise.all([getUpcomingShifts(), getMySignups(), searchParams]);
  const upcoming = shifts.filter((s) => !isPast(s.date, s.end));
  const map = Object.fromEntries(
    mine.map((m) => [m.shiftId, { id: m.id, slot: m.slot, position: m.waitlistPosition }]),
  );
  return <ShiftsView shifts={upcoming} mine={map} openId={upcoming.some((s) => s.id === open) ? open : undefined} />;
}
