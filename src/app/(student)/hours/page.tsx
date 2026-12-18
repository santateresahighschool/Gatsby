import { getMyHours } from "@/db";
import { HoursView } from "@/features/student/hours-view";

export const metadata = { title: "Hours" };

export default async function Page() {
  return <HoursView {...await getMyHours()} />;
}
