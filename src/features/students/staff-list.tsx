"use client";

// The Staff tab of People: who is on the school's staff list and whether they have signed in yet. Adding more goes
// through the same importer as students.

import { useRouter } from "next/navigation";
import type { StaffRow } from "@/db/types";
import { Empty } from "@/ui/feedback";

const STATE: Record<StaffRow["state"], string> = { admin: "Admin", joined: "Signed in", listed: "Not signed in yet", waiting: "Waiting for approval" };
const IMPORT = "/teacher/students/import?as=staff";
const GRID = "grid items-center gap-3 px-4 max-[899px]:px-5 grid-cols-[minmax(0,1fr)_minmax(0,1fr)_160px] max-[899px]:grid-cols-[minmax(0,1fr)_auto]";

export function StaffList({ staff, q }: { staff: StaffRow[]; q: string }) {
  const router = useRouter();
  const needle = q.trim().toLowerCase();
  const rows = needle ? staff.filter((s) => s.name.toLowerCase().includes(needle) || s.email.toLowerCase().includes(needle)) : staff;
  if (!staff.length) return <Empty action="Import staff" onAction={() => router.push(IMPORT)}>No staff yet.</Empty>;
  return (
    <div className="scroll-y flex-1">
      <div className={`${GRID} h-8 text-[12px] text-ink-3 max-[899px]:h-11 max-[899px]:text-[15px]`}>
        <span>Name</span>
        <span className="max-[899px]:hidden">Email</span>
        <span className="text-right">Status</span>
      </div>
      {rows.map((s) => (
        <div key={s.id} className={`${GRID} min-h-8 border-t border-line/60 py-1 max-[899px]:min-h-14 max-[899px]:py-2 max-[899px]:text-[16px]`}>
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-medium">{s.name}</span>
            <span className="truncate text-[13px] text-ink-3 min-[900px]:hidden">{s.email}</span>
          </span>
          <span className="truncate text-ink-2 max-[899px]:hidden">{s.email}</span>
          <span className={`text-right text-[13px] ${s.state === "waiting" ? "text-warn" : "text-ink-2"}`}>{STATE[s.state]}</span>
        </div>
      ))}
      {rows.length === 0 && <p className="px-4 py-6 text-[13px] text-ink-3">No staff match.</p>}
    </div>
  );
}
