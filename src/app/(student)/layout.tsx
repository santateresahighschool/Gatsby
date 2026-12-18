import { Suspense, ViewTransition } from "react";
import { getTimezone, getViewer } from "@/db";
import { getMyFlags } from "@/db/settings";
import { getMyLiveShift } from "@/db/student";
import { requireStudent } from "@/features/auth/session";
import { FlagsProvider } from "@/features/settings/use-flags";
import { TabBar } from "@/features/student/tab-bar";
import { ViewerProvider } from "@/features/student/viewer";
import { SchoolClockProvider } from "@/lib/school-clock";
import { Splash, SplashReady } from "@/ui/splash";

// The sign-in check answers before the first byte; the rest streams in behind the splash on a visit's first load.
export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  await requireStudent();
  return (
    <>
      <Splash />
      <Suspense fallback={<div className="student mx-auto h-dvh max-w-[430px]" />}>
        <Frame>{children}</Frame>
      </Suspense>
    </>
  );
}

async function Frame({ children }: { children: React.ReactNode }) {
  const [live, me, flags, tz] = await Promise.all([getMyLiveShift(), getViewer(), getMyFlags(), getTimezone()]);
  return (
    <SchoolClockProvider tz={tz}>
    <FlagsProvider initial={flags} canWrite={false}>
    <ViewerProvider value={{ name: me.name, grade: me.grade }}>
    <div className="student mx-auto flex h-dvh max-w-[430px] flex-col">
      <ViewTransition>
        <main className="scroll-y flex-1 pb-32">{children}</main>
      </ViewTransition>
      <TabBar canScan={!!live} />
    </div>
    <SplashReady />
    </ViewerProvider>
    </FlagsProvider>
    </SchoolClockProvider>
  );
}
