"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Search } from "lucide-react";
import { Button } from "@/ui/button";
import { cn } from "@/lib/cn";
import type { GroupWithMembers, StaffRow } from "@/db/types";
import { Chip, Empty, Segmented, ViewHeader } from "@/features/teacher/header";
import { Empty as Start } from "@/ui/feedback";
import { copy } from "@/features/teacher/setup-checklist";
import { useTeacher } from "@/features/teacher/store";
import { useHotkeys } from "@/features/teacher/use-hotkeys";
import { useListNav } from "@/features/teacher/use-list-nav";
import { useFlag } from "@/features/settings/use-flags";
import { useQueryState } from "@/features/teacher/use-query-state";
import { notJoined, notJoinedCount } from "./joined";
import { StaffList } from "./staff-list";
import { GroupBand, NewGroup } from "./group-band";
import { useGroups } from "./use-groups";
import { noRowsLine } from "./empty-copy";

// Phones get narrow number columns on the 20px gutter, and the behind-pace view trades Rank for Gap so the name keeps its room.
const GRID = "grid items-center gap-3 px-4 max-[899px]:px-5";
const cols = (behind: boolean) =>
  behind
    ? "grid-cols-[minmax(160px,1fr)_72px_88px_72px_64px] max-[899px]:grid-cols-[minmax(0,1fr)_48px_48px_48px]"
    : "grid-cols-[minmax(160px,1fr)_72px_88px_64px] max-[899px]:grid-cols-[minmax(0,1fr)_48px_48px_40px]";
// One decimal everywhere in the list, so the column lines up.
const tenth = (n: number) => (Math.round(n * 10) / 10).toFixed(1);

export function StudentsView({ staff = [], groups: fromServer = [], studentToken }: { staff?: StaffRow[]; groups?: GroupWithMembers[]; studentToken?: string }) {
  const { students } = useTeacher();
  const router = useRouter();
  const [tab, setTab] = useQueryState("tab", "students");
  const [view, setView] = useQueryState("view", "");
  const [grade, setGrade] = useQueryState("grade", "");
  const [sort, setSort] = useQueryState("sort", "");
  const [q, setQ] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const { groups, group, setGroup, groupOn, inGroup, setIn } = useGroups(fromServer, students);

  const onStaff = tab === "staff";
  const paceOn = useFlag("behind_pace");
  const behind = view === "behind-pace" && paceOn;
  const waiting = notJoinedCount(students);
  const unjoined = view === "not-joined" && waiting > 0;
  const grades = useMemo(() => [...new Set(students.map((s) => s.grade).filter((g) => g != null))].sort((a, b) => a - b), [students]);
  const gradeOn = grades.length > 1 && grades.map(String).includes(grade) ? grade : "";
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = students.filter((s) => (!behind || s.hours < s.goal) && (!unjoined || notJoined(s)) && (!gradeOn || String(s.grade) === gradeOn) && (!groupOn || inGroup.has(s.id)) && (!needle || s.name.toLowerCase().includes(needle)));
    if (sort) return list.sort((a, b) => (sort === "low" ? a.hours - b.hours : b.hours - a.hours));
    return behind ? list.sort((a, b) => b.goal - b.hours - (a.goal - a.hours)) : list;
  }, [students, behind, unjoined, gradeOn, groupOn, inGroup, sort, q]);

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
        crumbs={["People"]}
        switcher={<Segmented items={[{ id: "students", label: "Students" }, { id: "staff", label: "Staff" }]} value={onStaff ? "staff" : "students"} onChange={(v) => setTab(v === "students" ? null : v)} />}
        switcherTop
        display={onStaff ? <Button onClick={() => router.push("/teacher/students/import?as=staff")}>Import staff</Button> : <Button onClick={() => router.push("/teacher/students/import")}>Import roster</Button>}
        filters={
          <>
            <label className="flex h-7 items-center gap-1.5 rounded-control px-1.5 text-ink-3 max-[899px]:h-11 max-[899px]:basis-full max-[899px]:gap-2 max-[899px]:px-0 focus-within:text-ink focus-within:ring-2 focus-within:ring-accent">
              <Search size={15} strokeWidth={1.5} className="shrink-0 max-[899px]:size-5" />
              <input
                ref={input}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => e.key === "Escape" && q && (e.stopPropagation(), setQ(""))}
                placeholder="Search"
                aria-label="Search students"
                className="w-32 bg-transparent text-[13px] text-ink outline-none placeholder:text-ink-3 max-[899px]:h-full max-[899px]:min-w-0 max-[899px]:flex-1 max-[899px]:text-[16px]"
              />
            </label>
            {!onStaff && grades.length > 1 &&
              grades.map((g) => (
                <Chip key={g} active={gradeOn === String(g)} aria-pressed={gradeOn === String(g)} onClick={() => setGrade(gradeOn === String(g) ? null : String(g))}>
                  Grade {g}
                </Chip>
              ))}
            {!onStaff &&
              groups.map((g) => {
                const on = group === g.id;
                return (
                  <Chip key={g.id} active={on} aria-pressed={on} onClick={() => setGroup(on ? null : g.id)}>
                    {g.name} {g.members.filter((m) => m.confirmed).length}
                  </Chip>
                );
              })}
            {!onStaff && <NewGroup />}
            {!onStaff && waiting > 0 && (
              <Chip active={unjoined} aria-pressed={unjoined} onClick={() => setView(unjoined ? null : "not-joined")} onClear={unjoined ? () => setView(null) : undefined}>
                Not joined {waiting}
              </Chip>
            )}
            {!onStaff && paceOn && (
              <Chip active={behind} aria-pressed={behind} onClick={() => setView(behind ? null : "behind-pace")} onClear={behind ? () => setView(null) : undefined}>
                Behind pace
              </Chip>
            )}
          </>
        }
      />
      {onStaff ? (
        <StaffList staff={staff} q={q} />
      ) : (
      <div className="scroll-y flex-1">
        {groupOn && <GroupBand group={groupOn} students={students} onSet={(ids, on) => setIn(groupOn, ids, on)} />}
        <div className={cn(GRID, cols(behind), "h-8 text-[12px] text-ink-3 max-[899px]:h-11 max-[899px]:text-[15px]")}>
          <span>Name</span>
          <span>Grade</span>
          <button
            onClick={() => setSort(sort === "" ? "low" : sort === "low" ? "high" : null)}
            aria-label="Sort by hours"
            className="flex items-center justify-end gap-1 self-stretch rounded-control hover:text-ink focus-visible:ring-2 focus-visible:ring-accent"
          >
            {sort === "low" && <ArrowUp size={12} strokeWidth={1.5} className="shrink-0" />}
            {sort === "high" && <ArrowDown size={12} strokeWidth={1.5} className="shrink-0" />}
            Hours
          </button>
          {behind && <span className="text-right">Gap</span>}
          <span className={cn("text-right", behind && "max-[899px]:hidden")}>Rank</span>
        </div>
        {students.length === 0 && (
          <Start
            action="Import roster"
            onAction={() => router.push("/teacher/students/import")}
            also={
              studentToken && (
                <Button variant="outline" onClick={() => void copy(studentToken)} className="max-[899px]:h-11 max-[899px]:px-4">
                  Copy student link
                </Button>
              )
            }
          >
            No students yet.
          </Start>
        )}
        {students.length > 0 && rows.length === 0 && <Empty>{noRowsLine(behind, !!(q.trim() || gradeOn || groupOn))}</Empty>}
        {rows.map((s) => (
          <Link
            key={s.id}
            href={`/teacher/students/${s.id}`}
            prefetch
            data-row={s.id}
            onMouseDown={() => nav.setCurrent(s.id)}
            className={cn(GRID, cols(behind), "relative h-8 border-t border-line/60 hover:bg-panel max-[899px]:h-11 max-[899px]:text-[16px]")}
          >
            {nav.current === s.id && <span className="absolute inset-y-0 left-0 w-0.5 bg-accent" />}
            <span className="flex min-w-0 items-baseline gap-2">
              <span className="truncate font-medium">{s.name}</span>
              {notJoined(s) && <span className="shrink-0 text-[12px] text-ink-3 max-[899px]:text-[13px]">Not joined</span>}
            </span>
            <span className="num text-ink-2">{s.grade ?? "—"}</span>
            <span className="num text-right">{tenth(s.hours)}</span>
            {behind && <span className="num text-right text-ink-2">{s.hours < s.goal ? tenth(s.goal - s.hours) : "—"}</span>}
            <span className={cn("num text-right text-ink-3", behind && "max-[899px]:hidden")}>#{s.rank}</span>
          </Link>
        ))}
      </div>
      )}
    </>
  );
}
