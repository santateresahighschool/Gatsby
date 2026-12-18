import { redirect } from "next/navigation";
import { getLiveShift } from "@/db";
import { requireTeacher } from "@/features/auth/session";

export default async function Page() {
  await requireTeacher();
  const live = await getLiveShift();
  redirect(live ? `/kiosk/${live.id}` : "/teacher");
}
