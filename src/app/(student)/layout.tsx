import { Suspense } from "react";
import { getTimezone, getViewer } from "@/db";
import { getMyFlags } from "@/db/settings";
import { getMyLiveShift } from "@/db/student";
import { getMe, requireStudent } from "@/features/auth/session";
import { FlagsProvider } from "@/features/settings/use-flags";
import { StudentShell } from "@/features/student/shell";
import { ViewerProvider } from "@/features/student/viewer";
import { SchoolClockProvider } from "@/lib/school-clock";
import { Splash, SplashReady } from "@/ui/splash";

// The sign-in check answers before the first byte; the rest streams in behind the splash on a visit's first load.
export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  await requireStudent();
  const me = await getMe();
  const who = { school: me?.school?.name ?? "", name: me?.person.full_name ?? "", grade: me?.person.grade ?? null };
  return (
    <>
      <Splash />
      <Suspense fallback={<StudentShell {...who} canScan={false} loading />}>
        <Frame who={who}>{children}</Frame>
      </Suspense>
    </>
  );
}

async function Frame({ who, children }: { who: { school: string; name: string; grade: number | null }; children: React.ReactNode }) {
  const [live, me, flags, tz] = await Promise.all([getMyLiveShift(), getViewer(), getMyFlags(), getTimezone()]);
  return (
    <SchoolClockProvider tz={tz}>
    <FlagsProvider initial={flags} canWrite={false}>
      <ViewerProvider value={{ name: me.name, grade: me.grade }}>
        <StudentShell {...who} canScan={!!live}>
          {children}
        </StudentShell>
        <SplashReady />
      </ViewerProvider>
    </FlagsProvider>
    </SchoolClockProvider>
  );
}
