import { ViewTransition } from "react";
import { getViewer } from "@/db";
import { getMyFlags } from "@/db/settings";
import { requireStudent } from "@/features/auth/session";
import { getMyLiveShift } from "@/db/student";
import { FlagsProvider } from "@/features/settings/use-flags";
import { TabBar } from "@/features/student/tab-bar";
import { ViewerProvider } from "@/features/student/viewer";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  await requireStudent();
  const [live, me, flags] = await Promise.all([getMyLiveShift(), getViewer(), getMyFlags()]);
  return (
    <FlagsProvider initial={flags} canWrite={false}>
    <ViewerProvider value={{ name: me.name, grade: me.grade }}>
    <div className="student mx-auto flex h-dvh max-w-[430px] flex-col">
      <ViewTransition>
        <main className="scroll-y flex-1 pb-32">{children}</main>
      </ViewTransition>
      <TabBar canScan={!!live} />
    </div>
    </ViewerProvider>
    </FlagsProvider>
  );
}
