import { getLiveShift, getMyHours } from "@/db";
import { CheckInDone } from "@/features/student/check-in-done";
import { NOW, clock } from "@/lib/time";

export const metadata = { title: "Check in" };

export default async function Page({ searchParams }: { searchParams: Promise<{ out?: string }> }) {
  const [live, mine, { out }] = await Promise.all([getLiveShift(), getMyHours(), searchParams]);
  return <CheckInDone title={live?.title ?? "Shift"} time={clock(NOW.time, true)} out={out === "1"} total={mine.total} goal={mine.goal} />;
}
