import { notFound } from "next/navigation";
import { consoleFixture } from "@/features/home/console-fixture";
import { FlagsProvider } from "@/features/settings/use-flags";
import StudentError from "@/app/(student)/error";
import { CheckInDone } from "@/features/student/check-in-done";
import { HoursView } from "@/features/student/hours-view";
import { boardsOf } from "@/features/student/board";
import { LeaderboardView } from "@/features/student/leaderboard-view";
import { Skeleton } from "@/features/student/skeleton";
import { ShiftsView } from "@/features/student/shifts-view";
import { StudentShell } from "@/features/student/shell";
import { ViewerProvider } from "@/features/student/viewer";
import { SchoolClockProvider } from "@/lib/school-clock";
import { addDays, nowIn } from "@/lib/time";

const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone;
const NOW = nowIn(TZ);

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
    { id: "h3", label: "Campus cleanup", date: addDays(NOW.date, -1), hours: 1, state: "waiting" as const, term: "Fall 2026", canReport: true },
    { id: "h5", label: "Food drive", date: addDays(NOW.date, -2), hours: null, state: "absent" as const, term: "Fall 2026", reported: true, turnedDown: true, note: "Your check-in was never scanned." },
    { id: "h6", label: "Animal shelter weekend", date: addDays(NOW.date, -4), hours: 3, state: "rejected" as const, term: "Fall 2026", note: "The shelter could not confirm the dates. Ask Ms. Park to email me, then send it again." },
    { id: "h7", label: "Tutoring at church", date: addDays(NOW.date, -6), hours: 1.5, state: "rejected" as const, term: "Fall 2026" },
    { id: "h4", label: "Spring carnival", date: "2026-04-10", hours: 3, state: "credited" as const, term: "Spring 2026" },
  ];
  // /check-in sits outside the shell: the same screen in each state, with the picker that makes it tallest.
  if (v?.startsWith("checkin")) {
    const word = { shiftId: "00000000-0000-4000-8000-000000000000", choices: ["apple", "tree", "boat", "moon"] };
    const stay = { title: "Library shelving", room: "Room 204", inTime: "15:02" };
    const result = v === "checkin-in" ? { kind: "in" as const, ...stay } : v === "checkin-out" ? { kind: "out" as const, ...stay, minutes: 45 } : { kind: "none" as const, live: stay.title };
    return <CheckInDone result={result} who={{ name: "Maya Chen", email: "maya@example.org" }} home="/shifts" total={v === "checkin-out" ? 3 : 0} goal={25} word={v === "checkin-wait" || v === "checkin-out" ? undefined : word} />;
  }
  const long = v === "long";
  const wide = "Spring semester community garden and greenhouse volunteer day with the Eastside neighborhood association";
  const longShifts = upcoming.slice(0, 4).map((s, i) => (i === 0 ? { ...s, title: wide, location: "Building C, second floor science wing, room 214 beyond the north stairwell" } : s));
  const longItems = items.map((it, i) => (i === 0 ? { ...it, label: wide, note: "Supercalifragilisticexpialidocious_unbrokenreasonthatkeepsgoingandgoingandgoing and then some words after it." } : it));
  const longRows = students.map((r, i) => (i === 4 ? { ...r, name: "Maximilianoalexandrovich-Fitzgerald Wolfeschlegelsteinhausenbergerdorff" } : i === 1 ? { ...r, name: "Bartholomewalexanderjonathan Tran" } : r));
  const noGrade = v === "nograde";
  return (
    <SchoolClockProvider tz={TZ}>
    <FlagsProvider initial={noGrade ? { "feature.leaderboard": "grade" } : {}} canWrite={false}>
      <ViewerProvider value={{ name: long ? "Maximilianoalexandrovich-Fitzgerald Wolfeschlegelsteinhausenbergerdorff" : me.name, grade: noGrade ? null : me.grade }}>
        <StudentShell school={clubName} name={me.name} grade={me.grade} canScan={false}>
          {v === "loading" ? (
            <Skeleton title="Shifts" rows={6} row={64} pills top={52} cards />
          ) : v === "error" ? (
            <StudentError error={new Error("x")} retry={undefined as never} />
          ) : v === "shifts-empty" ? (
            <ShiftsView shifts={[]} mine={{}} />
          ) : v === "long" ? (
            <ShiftsView shifts={longShifts} mine={{ [longShifts[1].id]: { id: "su-mine", slot: "confirmed" as const } }} openId={longShifts[0].id} />
          ) : v === "long-hours" ? (
            <HoursView total={4.5} goal={20} term="Fall 2026" items={longItems} next={null} />
          ) : v === "long-board" ? (
            <LeaderboardView boards={boardsOf(longRows, me.id)} goal={25} term="Fall 2026" />
          ) : v === "nograde" ? (
            <LeaderboardView boards={boardsOf(students.map((r) => (r.id === me.id ? { ...r, grade: null as never } : r)), me.id)} goal={25} term="Fall 2026" />
          ) : v === "empty" ? (
            <HoursView total={0} goal={20} term="Fall 2026" items={[]} next={null} />
          ) : v === "hours" ? (
            <HoursView total={4.5} goal={20} term="Fall 2026" items={items} next={null} booked={6} />
          ) : v === "board-zero" ? (
            <LeaderboardView boards={boardsOf(students.map((r) => (r.id === me.id ? { ...r, hours: 0 } : r)), me.id)} goal={25} term="Fall 2026" />
          ) : v === "leaderboard" ? (
            <LeaderboardView boards={boardsOf(students, me.id)} goal={25} term="Fall 2026" />
          ) : (
            <ShiftsView shifts={upcoming} mine={mine} />
          )}
        </StudentShell>
      </ViewerProvider>
    </FlagsProvider>
    </SchoolClockProvider>
  );
}
