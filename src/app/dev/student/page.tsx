import { notFound } from "next/navigation";
import { consoleFixture } from "@/features/home/console-fixture";
import { FlagsProvider } from "@/features/settings/use-flags";
import { HoursView } from "@/features/student/hours-view";
import { LeaderboardView } from "@/features/student/leaderboard-view";
import { ShiftsView } from "@/features/student/shifts-view";
import { StudentShell } from "@/features/student/shell";
import { ViewerProvider } from "@/features/student/viewer";
import { addDays, nowIn } from "@/lib/time";

const NOW = nowIn(Intl.DateTimeFormat().resolvedOptions().timeZone);

export const dynamic = "force-dynamic";

// The real student screens over made-up data, so the shell can be photographed without a sign-in. Never served in production.
export default async function Page({ searchParams }: { searchParams: Promise<{ v?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const v = (await searchParams).v;
  const { shifts, students, clubName } = consoleFixture();
  const me = students[4];
  const upcoming = shifts.filter((s) => s.date >= NOW.date);
  const mine = { [upcoming[1].id]: { id: "su-mine", slot: "confirmed" as const }, [upcoming[2].id]: { id: "su-wait", slot: "waitlist" as const, position: 2 } };
  const items = [
    { id: "h1", label: "Library tutoring", date: addDays(NOW.date, -3), hours: 2, state: "credited" as const, term: "Fall 2026" },
    { id: "h2", label: "Back-to-school night", date: addDays(NOW.date, -1), hours: 2.5, state: "credited" as const, term: "Fall 2026" },
    { id: "h3", label: "Campus cleanup", date: addDays(NOW.date, -1), hours: 1, state: "waiting" as const, term: "Fall 2026" },
    { id: "h4", label: "Spring carnival", date: "2026-04-10", hours: 3, state: "credited" as const, term: "Spring 2026" },
  ];
  return (
    <FlagsProvider initial={{}} canWrite={false}>
      <ViewerProvider value={{ name: me.name, grade: me.grade }}>
        <StudentShell school={clubName} name={me.name} grade={me.grade} canScan={false}>
          {v === "hours" ? (
            <HoursView total={4.5} goal={20} term="Fall 2026" items={items} next={null} />
          ) : v === "leaderboard" ? (
            <LeaderboardView rows={students} viewerId={me.id} />
          ) : (
            <ShiftsView shifts={upcoming} mine={mine} />
          )}
        </StudentShell>
      </ViewerProvider>
    </FlagsProvider>
  );
}
