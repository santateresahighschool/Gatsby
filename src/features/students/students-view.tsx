"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Search } from "lucide-react";
import { Button } from "@/ui/button";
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
  const [grade, setGrade] = useQueryState("grade", "");
  const [sort, setSort] = useQueryState("sort", "");
  const [q, setQ] = useState("");
  const input = useRef<HTMLInputElement>(null);

  const paceOn = useFlag("behind_pace");
  const behind = view === "behind-pace" && paceOn;
  const grades = useMemo(() => [...new Set(students.map((s) => s.grade).filter((g) => g != null))].sort((a, b) => a - b), [students]);
  const gradeOn = grades.length > 1 && grades.map(String).includes(grade) ? grade : "";
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = students.filter((s) => (!behind || s.hours < s.goal) && (!gradeOn || String(s.grade) === gradeOn) && (!needle || s.name.toLowerCase().includes(needle)));
    if (sort) return list.sort((a, b) => (sort === "low" ? a.hours - b.hours : b.hours - a.hours));
    return behind ? list.sort((a, b) => b.goal - b.hours - (a.goal - a.hours)) : list;
  }, [students, behind, gradeOn, sort, q]);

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
        display={
          <Button onClick={() => router.push("/teacher/students/import")}>Import roster</Button>
        }
        filters={
          <>
            <label className="flex h-7 items-center gap-1.5 rounded-control px-1.5 max-[899px]:basis-full text-ink-3 focus-within:text-ink focus-within:ring-2 focus-within:ring-accent">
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
            {grades.length > 1 &&
              grades.map((g) => (
                <Chip key={g} active={gradeOn === String(g)} aria-pressed={gradeOn === String(g)} onClick={() => setGrade(gradeOn === String(g) ? null : String(g))}>
                  Grade {g}
                </Chip>
              ))}
            {behind && <Chip onClear={() => setView(null)}>Behind pace</Chip>}
          </>
        }
      />
      <div className="scroll-y flex-1">
        <div className={cn(GRID, cols(behind), "h-8 text-[12px] text-ink-3")}>
          <span>Name</span>
          <span>Grade</span>
          <button
            onClick={() => setSort(sort === "" ? "low" : sort === "low" ? "high" : null)}
            aria-label="Sort by hours"
            className="flex items-center justify-end gap-1 rounded-control hover:text-ink focus-visible:ring-2 focus-visible:ring-accent"
          >
            {sort === "low" && <ArrowUp size={12} strokeWidth={1.5} />}
            {sort === "high" && <ArrowDown size={12} strokeWidth={1.5} />}
            Hours
          </button>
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
            <span className="num text-ink-2">{s.grade ?? "—"}</span>
            <span className="num text-right">{hours(s.hours)}</span>
            {behind && <span className="num text-right text-ink-2">{s.hours < s.goal ? hours(s.goal - s.hours) : "—"}</span>}
            <span className="num text-right text-ink-3">#{s.rank}</span>
          </Link>
        ))}
      </div>
    </>
  );
}
