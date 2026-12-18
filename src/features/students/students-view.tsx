"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { cn } from "@/lib/cn";
import { hours } from "@/lib/time";
import { Chip, Empty, ViewHeader } from "@/features/teacher/header";
import { Empty as Start } from "@/ui/feedback";
import { useTeacher } from "@/features/teacher/store";
import { useHotkeys } from "@/features/teacher/use-hotkeys";
import { useListNav } from "@/features/teacher/use-list-nav";
import { useFlag } from "@/features/settings/use-flags";
import { useQueryState } from "@/features/teacher/use-query-state";

const GRID = "grid items-center gap-3 px-4";
const cols = (behind: boolean) => (behind ? "grid-cols-[minmax(160px,1fr)_72px_88px_72px_64px]" : "grid-cols-[minmax(160px,1fr)_72px_88px_64px]");

export function StudentsView() {
  const { students } = useTeacher();
  const router = useRouter();
  const [view, setView] = useQueryState("view", "");
  const [q, setQ] = useState("");
  const input = useRef<HTMLInputElement>(null);

  const paceOn = useFlag("behind_pace");
  const behind = view === "behind-pace" && paceOn;
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = students.filter((s) => (!behind || s.hours < s.goal) && (!needle || s.name.toLowerCase().includes(needle)));
    return behind ? list.sort((a, b) => b.goal - b.hours - (a.goal - a.hours)) : list;
  }, [students, behind, q]);

  const nav = useListNav(rows.map((s) => s.id));
  useHotkeys({
    "/": (e) => {
      e.preventDefault();
      input.current?.focus();
    },
    j: () => nav.move(1),
    k: () => nav.move(-1),
    enter: () => nav.current && router.push(`/teacher/students/${nav.current}`),
  });

  return (
    <>
      <ViewHeader
        crumbs={["Students"]}
        filters={
          <>
            <label className="flex h-7 items-center gap-1.5 px-1.5 text-ink-3 focus-within:text-ink">
              <Search size={15} strokeWidth={1.5} />
              <input
                ref={input}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => e.key === "Escape" && q && (e.stopPropagation(), setQ(""))}
                placeholder="Search"
                aria-label="Search students"
                className="w-32 bg-transparent text-[13px] text-ink outline-none placeholder:text-ink-3"
              />
            </label>
            {behind && <Chip onClear={() => setView(null)}>Behind pace</Chip>}
          </>
        }
      />
      <div className="scroll-y flex-1">
        <div className={cn(GRID, cols(behind), "h-8 text-[12px] text-ink-3")}>
          <span>Name</span>
          <span>Grade</span>
          <span className="text-right">Hours</span>
          {behind && <span className="text-right">Gap</span>}
          <span className="text-right">Rank</span>
        </div>
        {students.length === 0 && (
          <Start action="Import roster" onAction={() => router.push("/teacher/students/import")}>
            No students yet.
          </Start>
        )}
        {students.length > 0 && rows.length === 0 && <Empty>No students match.</Empty>}
        {rows.map((s) => (
          <Link
            key={s.id}
            href={`/teacher/students/${s.id}`}
            prefetch
            data-row={s.id}
            onMouseDown={() => nav.setCurrent(s.id)}
            className={cn(GRID, cols(behind), "relative h-8 border-t border-line/60 hover:bg-panel")}
          >
            {nav.current === s.id && <span className="absolute inset-y-0 left-0 w-0.5 bg-accent" />}
            <span className="truncate font-medium">{s.name}</span>
            <span className="num text-ink-2">{s.grade}</span>
            <span className="num text-right">{hours(s.hours)}</span>
            {behind && <span className="num text-right text-ink-2">{s.hours < s.goal ? hours(s.goal - s.hours) : "—"}</span>}
            <span className="num text-right text-ink-3">#{s.rank}</span>
          </Link>
        ))}
      </div>
    </>
  );
}
