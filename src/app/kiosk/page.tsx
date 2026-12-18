import { redirect } from "next/navigation";
import { getLiveShift } from "@/db";

export default async function Page() {
  const live = await getLiveShift();
  redirect(`/kiosk/${live?.id ?? "sh-help-1218"}`);
}
