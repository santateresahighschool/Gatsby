import type { Metadata } from "next";
import { Suspense } from "react";
import { getSchool, getShifts, getSignups, getStudents } from "@/db";
import { pendingRequestCount } from "@/db/review";
import { getSettings } from "@/db/settings";
import { getMe, requireTeacher } from "@/features/auth/session";
import { FlagsProvider } from "@/features/settings/use-flags";
import { TeacherShell } from "@/features/teacher/shell";
import { ShellSkeleton } from "@/features/teacher/shell-skeleton";
import { Warm } from "@/features/teacher/warm";
import { Splash, SplashReady } from "@/ui/splash";

export const metadata: Metadata = { title: { default: "Teacher", template: "%s · Gatsby" } };

// The sign-in check answers before the first byte; the console's data streams in behind the splash (first load
// of a visit) or the shell skeleton (any later hard load), so nothing waits on the slowest read to start painting.
export default async function TeacherLayout({ children }: { children: React.ReactNode }) {
  await requireTeacher();
  const me = await getMe();
  return (
    <>
      <Splash />
      <Suspense fallback={<ShellSkeleton clubName={me?.school?.name ?? ""} />}>
        <Console personId={me?.person.id}>{children}</Console>
      </Suspense>
    </>
  );
}

async function Console({ children, personId }: { children: React.ReactNode; personId?: string }) {
  const [school, shifts, signups, students, settings, requests] = await Promise.all([getSchool(), getShifts(), getSignups(), getStudents(), getSettings(), pendingRequestCount()]);
  return (
    <FlagsProvider initial={settings} canWrite>
      <TeacherShell clubName={school.name} tz={school.timezone} goal={school.hoursGoal} shifts={shifts} signups={signups} students={students} requests={requests} personId={personId}>
        {children}
      </TeacherShell>
      <SplashReady />
      <Warm />
    </FlagsProvider>
  );
}
