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

// The real console over made-up data, so scripts/home-shot.mjs can photograph it for the front page. Never served in production.
export default async function Page({ searchParams }: { searchParams: Promise<{ v?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const View = VIEWS[(await searchParams).v as keyof typeof VIEWS] ?? SignupsView;
  return (
    <FlagsProvider initial={{}} canWrite={false}>
      <TeacherShell {...consoleFixture()}>
        <View />
      </TeacherShell>
    </FlagsProvider>
  );
}
