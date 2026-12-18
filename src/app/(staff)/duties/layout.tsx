import { ViewTransition } from "react";
import { getTimezone, getViewer } from "@/db";
import { getMyFlags } from "@/db/settings";
import { requireStaff } from "@/features/auth/session";
import { FlagsProvider } from "@/features/settings/use-flags";
import { TabBar } from "@/features/staff/tab-bar";
import { SchoolClockProvider } from "@/lib/school-clock";
import { ViewerProvider } from "@/features/student/viewer";

export const metadata = { title: { default: "Duties", template: "%s · Gatsby" } };

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  await requireStaff();
  const [me, flags, tz] = await Promise.all([getViewer(), getMyFlags(), getTimezone()]);
  return (
    <SchoolClockProvider tz={tz}>
      <FlagsProvider initial={flags} canWrite={false}>
        <ViewerProvider value={{ name: me.name, grade: null }}>
          <div className="student mx-auto flex h-dvh max-w-[430px] flex-col lg:max-w-[560px]">
            <ViewTransition>
              <main className="scroll-y flex-1 pb-32">{children}</main>
            </ViewTransition>
            <TabBar />
          </div>
        </ViewerProvider>
      </FlagsProvider>
    </SchoolClockProvider>
  );
}
