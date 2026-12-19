"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSchoolClock } from "@/lib/school-clock";
import { clock, dayShort, hours, range } from "@/lib/time";
import { Kbd } from "@/ui/kbd";
import { useRailFocus } from "./rail-focus";
import { useTeacher } from "./store";

const Quiet = ({ children }: { children: React.ReactNode }) => <p className="text-ink-3">{children}</p>;
const Label = ({ children }: { children: React.ReactNode }) => <h3 className="mt-4 mb-1 text-[12px] text-ink-3 first:mt-0">{children}</h3>;
const Line = ({ children, end }: { children: React.ReactNode; end?: React.ReactNode }) => (
  <div className="flex min-h-7 items-center justify-between gap-3">
    <span className="min-w-0 truncate">{children}</span>
    {end && <span className="num shrink-0 text-ink-3">{end}</span>}
  </div>
);

// Candidate 1: what the highlighted row is. A student shows hours and upcoming shifts, a shift shows who is on it, so the list stays a list.
export function ContextPanel() {
  const t = useTeacher();
  const clockNow = useSchoolClock().now();
  const id = useRailFocus();
  const signup = id ? t.signups.find((r) => r.id === id) : undefined;
  const student = id ? (t.students.find((s) => s.id === id) ?? (signup && t.students.find((s) => s.id === signup.studentId))) : undefined;
  const shift = id && !student ? t.shifts.find((s) => s.id === id) : undefined;

  if (student) {
    const mine = t.signups.filter((r) => r.studentId === student.id && r.slot === "confirmed");
    const next = mine.filter((r) => r.shift.date >= clockNow.date && r.attendance === "signed_up").sort((a, b) => a.shift.date.localeCompare(b.shift.date)).slice(0, 4);
    return (
      <>
        <h2 className="text-[15px] font-medium">{student.name}</h2>
        <p className="text-ink-3">{student.grade ? `Grade ${student.grade}` : "No grade yet"}</p>
        <Label>Hours</Label>
        <Line end={`of ${hours(student.goal)}`}>{hours(student.hours)}</Line>
        <Label>Coming up</Label>
        {next.length ? next.map((r) => <Line key={r.id} end={dayShort(r.shift.date)}>{r.shift.title}</Line>) : <Quiet>Nothing signed up.</Quiet>}
        <Link href={`/teacher/students/${student.id}`} className="mt-4 inline-block text-ink-2 underline underline-offset-2 hover:text-ink">Open {student.name.split(" ")[0]}</Link>
      </>
    );
  }
  if (shift) {
    const on = t.signups.filter((r) => r.shiftId === shift.id && r.slot === "confirmed");
    return (
      <>
        <h2 className="text-[15px] font-medium">{shift.title}</h2>
        <p className="num text-ink-3">{range(shift.start, shift.end)}{shift.location && ` · ${shift.location}`}</p>
        <Label>Filled</Label>
        <Line end={`${shift.checkedIn} here`}>{shift.filled} of {shift.capacity}</Line>
        <Label>Signed up</Label>
        {on.length ? on.slice(0, 10).map((r) => <Line key={r.id} end={r.attendance === "here" ? "here" : undefined}>{r.student.name}</Line>) : <Quiet>No one yet.</Quiet>}
        {on.length > 10 && <Quiet>and {on.length - 10} more</Quiet>}
      </>
    );
  }
  return <Quiet>Move down a list with <Kbd>J</Kbd> <Kbd>K</Kbd> and the person or shift shows here.</Quiet>;
}

// Candidate 2: what is happening now. Shifts under way with their door counts, the newest arrivals, and what waits in Review.
export function LivePanel() {
  const t = useTeacher();
  const now = useSchoolClock().now();
  const today = t.shifts.filter((s) => s.date === now.date);
  const live = today.filter((s) => s.start <= now.time && now.time < s.end);
  const arrivals = t.signups.filter((r) => r.shift.date === now.date && r.checkedIn).sort((a, b) => (b.checkedIn ?? "").localeCompare(a.checkedIn ?? "")).slice(0, 8);
  return (
    <>
      <Label>Under way</Label>
      {live.length ? live.map((s) => (
        <Link key={s.id} href={`/teacher/signups?shift=${s.id}&view=all`} className="block rounded-control hover:bg-black/[0.04]">
          <Line end={`${s.checkedIn} of ${s.filled} here`}>{s.title}</Line>
        </Link>
      )) : <Quiet>No shift is under way.</Quiet>}
      <Label>Just arrived</Label>
      {arrivals.length ? arrivals.map((r) => <Line key={r.id} end={clock(r.checkedIn ?? "", true)}>{r.student.name}</Line>) : <Quiet>No check-ins today yet.</Quiet>}
      <Label>Waiting for you</Label>
      {t.reviewCount ? <Link href="/teacher/review" className="text-ink-2 underline underline-offset-2 hover:text-ink">{t.reviewCount} to review</Link> : <Quiet>Review is clear.</Quiet>}
    </>
  );
}

const KEYS: Record<string, [string, string][]> = {
  "/teacher/review": [["D or →", "Present"], ["A or ←", "Absent"], ["W or ↑", "More"], ["Z", "Undo"]],
  "/teacher/signups": [["J K", "Move"], ["X", "Select"], ["Space", "Peek"], ["A", "Mark present"], ["N", "Mark absent"]],
  "/teacher/students": [["J K", "Move"], ["Enter", "Open"], ["/", "Search"]],
  "/teacher/calendar": [["C", "New shift"], ["Q E", "Step a week"]],
};

// Candidate 3: help that follows the screen. The keys that work here, a pointer to every shortcut, and the guides.
export function HelpPanel() {
  const t = useTeacher();
  const path = usePathname();
  const keys = Object.entries(KEYS).find(([p]) => path.startsWith(p))?.[1] ?? [["C", "New shift"], ["G then T", "Go to Today"]];
  return (
    <>
      <Label>On this screen</Label>
      {keys.map(([k, what]) => <Line key={k} end={<Kbd>{k}</Kbd>}>{what}</Line>)}
      <button onClick={() => t.setHelpOpen(true)} className="mt-3 text-ink-2 underline underline-offset-2 hover:text-ink">All shortcuts</button>
      <Label>Guides</Label>
      <a href="/docs" target="_blank" rel="noopener" className="text-ink-2 underline underline-offset-2 hover:text-ink">Open the docs</a>
    </>
  );
}
