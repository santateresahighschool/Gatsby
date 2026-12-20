import { getCheckChoices } from "@/db/check-word";
import { getMyCheckIn } from "@/db/student";
import { CheckInDone } from "@/features/student/check-in-done";
import { resolveCheckIn } from "@/features/student/check-in-result";

export const metadata = { title: "Check in" };

// Shows only what the database says. The kiosk route passes ?r=in|out|just_in|error:<code>; the session decides the rest.
export default async function Page({ searchParams }: { searchParams: Promise<{ r?: string }> }) {
  const [{ visit, live, liveId, next, total, goal, who, role, home }, { r }] = await Promise.all([getMyCheckIn(), searchParams]);
  // The four pictures appear only while the adviser has one up for a shift I am confirmed on.
  const choices = liveId ? await getCheckChoices(liveId).catch(() => []) : [];
  return <CheckInDone result={resolveCheckIn({ r, visit, live, liveId, next, role })} who={who} home={home} total={total} goal={goal} word={liveId && choices.length === 4 ? { shiftId: liveId, choices } : undefined} />;
}
