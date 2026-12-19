import { getStaffAlerts } from "@/db";
import { getStaffSetup, listJoinLinks } from "@/db/join";
import { getMe } from "@/features/auth/session";
import { StaffAlerts } from "@/features/staff/alerts-strip";
import { TodayView } from "@/features/teacher/today-view";

export const metadata = { title: "Today" };

export default async function Page() {
  // Importing and approving are admin work, so only an admin sees the checklist and pays for its reads.
  const me = await getMe();
  const admin = me?.person.is_admin;
  const [alerts, links, staff] = await Promise.all([getStaffAlerts(), admin ? listJoinLinks() : [], admin ? getStaffSetup() : undefined]);
  const token = (kind: string) => links.find((l) => l.kind === kind)?.token;
  return (
    <TodayView
      personId={me?.person.id ?? ""}
      alerts={alerts.length ? <StaffAlerts alerts={alerts} /> : undefined}
      setup={staff && { ...staff, studentToken: token("student"), staffToken: token("staff") }}
    />
  );
}
