import { ViewTransition } from "react";
import { getLiveShift } from "@/db";
import { TabBar } from "@/features/student/tab-bar";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const live = await getLiveShift();
  return (
    <div className="student mx-auto flex h-dvh max-w-[430px] flex-col">
      <ViewTransition>
        <main className="scroll-y flex-1 pb-32">{children}</main>
      </ViewTransition>
      <TabBar canScan={!!live} />
    </div>
  );
}
