import { ViewTransition } from "react";
import { getLiveShift, getViewer } from "@/db";
import { TabBar } from "@/features/student/tab-bar";
import { ViewerProvider } from "@/features/student/viewer";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const [live, me] = await Promise.all([getLiveShift(), getViewer()]);
  return (
    <ViewerProvider value={{ name: me.name, grade: me.grade }}>
    <div className="student mx-auto flex h-dvh max-w-[430px] flex-col">
      <ViewTransition>
        <main className="scroll-y flex-1 pb-32">{children}</main>
      </ViewTransition>
      <TabBar canScan={!!live} />
    </div>
    </ViewerProvider>
  );
}
