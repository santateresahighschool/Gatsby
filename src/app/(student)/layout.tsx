import { Suspense } from "react";
import { getTimezone, getViewer } from "@/db";
import { getMyFlags } from "@/db/settings";
import { getMyGroups, getMyLiveShift } from "@/db/student";
import { getMe, getSignInName, requireStudent } from "@/features/auth/session";
import { FlagsProvider } from "@/features/settings/use-flags";
import { placeLine } from "@/features/student/place";
import { StudentShell } from "@/features/student/shell";
import { ViewerProvider } from "@/features/student/viewer";
import { NamePrompt } from "@/features/join/name-prompt";
import { SchoolClockProvider } from "@/lib/school-clock";
import { Splash, SplashReady } from "@/ui/splash";

// The sign-in check answers before the first byte; the rest streams in behind the splash on a visit's first load.
export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  await requireStudent();
  const me = await getMe();
  const who = { school: me?.school?.name ?? "", name: me?.person.full_name ?? "", grade: me?.person.grade ?? null, period: (me?.person as { period?: number | null } | undefined)?.period ?? null };
  // The column is newer than the generated types.
  const hideOnBoard = (me?.person as { hide_on_board?: boolean } | undefined)?.hide_on_board === true;
  // Accounts made before names were asked for carry their email as a name; ask once, on this open.
  const needsName = !!me && me.person.full_name.trim().toLowerCase() === me.person.email;
  // A student who signed in from a school address and never saw the join form has no grade either.
  const needsGrade = !!me && me.person.role === "student" && me.person.grade === null;
  const suggestion = needsName ? await getSignInName() : "";
  return (
    <>
      <Splash />
      <Suspense fallback={<StudentShell school={who.school} name={who.name} grade={who.grade} canScan={false} loading />}>
        <Frame who={who} hideOnBoard={hideOnBoard}>{children}</Frame>
      </Suspense>
      {(needsName || needsGrade) && <NamePrompt suggestion={suggestion} needsName={needsName} needsGrade={needsGrade} />}
    </>
  );
}

async function Frame({ who, hideOnBoard, children }: { who: { school: string; name: string; grade: number | null; period: number | null }; hideOnBoard: boolean; children: React.ReactNode }) {
  const [live, me, flags, tz, groups] = await Promise.all([getMyLiveShift(), getViewer(), getMyFlags(), getTimezone(), getMyGroups()]);
  return (
    <SchoolClockProvider tz={tz}>
    <FlagsProvider initial={flags} canWrite={false}>
      <ViewerProvider value={{ name: me.name, grade: me.grade, hideOnBoard, place: placeLine({ school: who.school, period: who.period, groups }) }}>
        <StudentShell school={who.school} name={who.name} grade={who.grade} canScan={!!live}>
          {children}
        </StudentShell>
        <SplashReady />
      </ViewerProvider>
    </FlagsProvider>
    </SchoolClockProvider>
  );
}
