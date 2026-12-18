import { getOpenStaffShifts, getTimezone } from "@/db";
import { OpenView } from "@/features/staff/open-view";
import { addDays, nowIn } from "@/lib/time";

export const metadata = { title: "Open" };

export default async function Page() {
  const today = nowIn(await getTimezone()).date;
  const shifts = await getOpenStaffShifts(today, addDays(today, 30));
  return <OpenView shifts={shifts} />;
}
