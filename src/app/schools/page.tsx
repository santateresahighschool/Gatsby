import { redirect } from "next/navigation";
import { SchoolPicker } from "@/features/auth/school-picker";
import { listSchoolChoices } from "@/features/auth/schools";
import { landing } from "@/features/auth/claim";
import { getMe } from "@/features/auth/session";

export const metadata = { title: "Pick your school" };

export default async function Page() {
  const schools = await listSchoolChoices();
  if (schools.length === 0) redirect((await getMe()) ? await landing() : "/sign-in");
  if (schools.length === 1 && schools[0].active) redirect(await landing());
  return <SchoolPicker schools={schools} />;
}
