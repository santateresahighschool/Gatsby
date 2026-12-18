import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getUpcomingShifts } from "@/db";
import { requireTeacher } from "@/features/auth/session";
import { KioskPicker } from "@/features/kiosk/kiosk-picker";
import { pickKiosk } from "@/features/kiosk/pick";
import { NOW } from "@/lib/time";

export const metadata = { title: "Kiosk" };

export default async function Page() {
  await connection();
  await requireTeacher();
  const pick = pickKiosk(await getUpcomingShifts(), { date: NOW.date, time: NOW.time });
  if ("open" in pick) redirect(`/kiosk/${pick.open}`);
  return <KioskPicker shifts={pick.choices} />;
}
