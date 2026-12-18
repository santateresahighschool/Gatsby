import { getMyCheckIn } from "@/db/student";
import { CheckInDone } from "@/features/student/check-in-done";
import { resolveCheckIn } from "@/features/student/check-in-result";

export const metadata = { title: "Check in" };

// Shows only what the database says. The kiosk route passes ?r=in|out|just_in|error:<code>; the session decides the rest.
export default async function Page({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const [{ visit, live, total, goal }, { r }] = await Promise.all([getMyCheckIn(), searchParams]);
  return <CheckInDone result={resolveCheckIn({ r, visit, live })} total={total} goal={goal} />;
}
