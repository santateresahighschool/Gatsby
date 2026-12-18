import { getStaffAlerts } from "@/db";
import { StaffAlerts } from "@/features/staff/alerts-strip";
import { TodayView } from "@/features/teacher/today-view";

export const metadata = { title: "Today" };

export default async function Page() {
  const alerts = await getStaffAlerts();
  return <TodayView alerts={alerts.length ? <StaffAlerts alerts={alerts} /> : undefined} />;
}
