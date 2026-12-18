import { dropCutoffHours, getMyDuties, getOpenStaffShifts, getTimezone } from "@/db";
import { DutiesView } from "@/features/staff/duties-view";
import { addDays, nowIn, weekStart } from "@/lib/time";

export const metadata = { title: "Duties" };

export default async function Page() {
  const today = nowIn(await getTimezone()).date;
  const [duties, cutoffHours] = await Promise.all([getMyDuties(today, addDays(today, 120)), dropCutoffHours()]);
  let open = null;
  // Someone on no duty sees what they could pick up instead of an empty list (what-if row 12).
  if (!duties.length) {
    const free = (await getOpenStaffShifts(today, addDays(today, 30))).filter((s) => !s.mine && !s.closed && !s.clash && s.filled < s.capacity);
    const weekEnd = addDays(weekStart(today), 6);
    open = { week: free.filter((s) => s.date <= weekEnd).length, month: free.length };
  }
  return <DutiesView duties={duties} cutoffHours={cutoffHours} open={open} />;
}
