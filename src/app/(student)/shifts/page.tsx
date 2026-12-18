import { getMySignups, getShifts } from "@/db";
import { ShiftsView } from "@/features/student/shifts-view";
import { isPast } from "@/lib/time";

export const metadata = { title: "Shifts" };

export default async function Page() {
  const [shifts, mine] = await Promise.all([getShifts(), getMySignups()]);
  const upcoming = shifts.filter((s) => !isPast(s.date, s.end));
  const map = Object.fromEntries(
    mine.map((m) => [m.shiftId, { slot: m.slot, position: m.waitlistPosition }]),
  );
  return <ShiftsView shifts={upcoming} mine={map} />;
}
