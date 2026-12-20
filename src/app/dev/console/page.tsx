import { notFound } from "next/navigation";
import { CalendarView } from "@/features/calendar/calendar-view";
import { consoleFixture } from "@/features/home/console-fixture";
import { ReviewView } from "@/features/review/review-view";
import { FlagsProvider } from "@/features/settings/use-flags";
import { SignupsView } from "@/features/signups/signups-view";
import { StudentsView } from "@/features/students/students-view";
import { TeacherShell } from "@/features/teacher/shell";
import { TodayView } from "@/features/teacher/today-view";

export const dynamic = "force-dynamic";

const VIEWS = { signups: SignupsView, review: ReviewView, calendar: CalendarView, students: StudentsView, today: TodayView };

const ASKED = [
  { id: "00000000-0000-4000-8000-000000000001", who: "Maya Chen", kind: "asked" as const, what: "Food drive at St. Clare", hours: 2, at: "2026-12-12T18:00:00Z" },
  { id: "00000000-0000-4000-8000-000000000002", who: "Liam Ortiz", kind: "wrong" as const, what: "Car wash on Sat Dec 6 - I stayed to clean up", hours: 1.5, at: "2026-12-13T18:00:00Z" },
];

// The real console over made-up data, for design review shots. Never served in production.
export default async function Page({ searchParams }: { searchParams: Promise<{ v?: string; waiting?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const q = await searchParams;
  const View = VIEWS[q.v as keyof typeof VIEWS] ?? SignupsView;
  // ?waiting=N shows Today's row for staff who asked to join, which a fresh fixture has none of.
  const setup = q.waiting ? { staff: 1, waiting: Number(q.waiting), studentsIn: 3, canvas: true } : undefined;
  return (
    <FlagsProvider initial={{}} canWrite={false}>
      <TeacherShell {...consoleFixture()} personId="dev">
        {q.v === "today" ? <TodayView setup={setup} /> : q.v === "review" ? <ReviewView requests={Promise.resolve(ASKED)} /> : <View />}
      </TeacherShell>
    </FlagsProvider>
  );
}
