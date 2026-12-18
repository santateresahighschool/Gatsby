import { getOpenStaffShifts } from "@/db";
import { OpenView } from "@/features/staff/open-view";
import { NOW, addDays } from "@/lib/time";

export const metadata = { title: "Open" };

export default async function Page() {
  const shifts = await getOpenStaffShifts(NOW.date, addDays(NOW.date, 30));
  return <OpenView shifts={shifts} />;
}
