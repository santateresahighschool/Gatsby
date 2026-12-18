import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getTimezone, getUpcomingShifts } from "@/db";
import { requireTeacher } from "@/features/auth/session";
import { KioskPicker } from "@/features/kiosk/kiosk-picker";
import { pickKiosk } from "@/features/kiosk/pick";
import { nowIn } from "@/lib/time";

export const metadata = { title: "Kiosk" };

export default async function Page() {
  await connection();
  await requireTeacher();
  const [shifts, tz] = await Promise.all([getUpcomingShifts(), getTimezone()]);
  const pick = pickKiosk(shifts, nowIn(tz));
  if ("open" in pick) redirect(`/kiosk/${pick.open}`);
  return <KioskPicker shifts={pick.choices} tz={tz} />;
}
