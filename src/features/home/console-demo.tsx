"use client";

// The front page's console, a light live copy of the real one (ADR 0051): the same words and made-up data as console-fixture.ts, three screens you can click through, and nothing that reaches a server.
import { useMemo, useState } from "react";
import Link from "next/link";
import { Check, Inbox, ListChecks, Users, type LucideIcon } from "lucide-react";
import type { ShiftWithCounts, SignupRow } from "@/db/types";
import { cn } from "@/lib/cn";
import { clock, dayShort, range } from "@/lib/time";
import { Mark } from "@/ui/wordmark";
import { consoleFixture } from "./console-fixture";
import { ReviewScreen, StudentsScreen, type Decisions } from "./console-demo-screens";

type Tab = "review" | "signups" | "students";
const TABS: [Tab, string, LucideIcon][] = [
  ["signups", "Signups", ListChecks],
  ["review", "Review", Inbox],
  ["students", "Students", Users],
];
const FILTERS = ["Upcoming", "Needs attention", "All"] as const;

const needsReview = (a: string) => a === "review" || a === "missing_checkout";
const STATUS: Record<string, string> = { signed_up: "Signed up", here: "Here", review: "Review", missing_checkout: "No check-out", present: "Present", absent: "Absent" };

export function ConsoleDemo() {
  const data = useMemo(() => consoleFixture(), []);
  const [tab, setTab] = useState<Tab>("signups");
  const [decided, setDecided] = useState<Decisions>({});
  const pending = data.signups.filter((r) => needsReview(r.attendance) && !decided[r.id]).length;

  return (
    <div className="flex h-[520px] flex-col text-[13px] leading-5 md:h-[600px] md:flex-row">
      <nav aria-label="Console" className="flex shrink-0 gap-1 overflow-x-auto border-b border-line bg-panel p-2 md:w-[200px] md:flex-col md:overflow-visible md:border-r md:border-b-0 md:p-3">
        <span className="hidden items-center gap-2 px-2 pb-3 text-[13px] font-semibold md:flex">
          <Mark className="text-[16px]" />
          {data.clubName}
        </span>
        {TABS.map(([id, label, Icon]) => (
          // token-ok: tabs are plain buttons in a preview, not a feature screen
          <button key={id} type="button" aria-current={tab === id} onClick={() => setTab(id)} className={cn("hit flex h-8 shrink-0 items-center gap-2 rounded-[8px] px-3 text-ink-2 transition-colors hover:bg-black/[0.04]", tab === id && "bg-black/[0.06] font-medium text-ink")}>
            <Icon size={15} strokeWidth={1.75} />
            {label}
            {id === "review" && pending > 0 && <span className="ml-auto rounded-full bg-black/[0.06] px-1.5 text-[11px] text-ink-2">{pending}</span>}
          </button>
        ))}
      </nav>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-bg">
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-line px-4">
          <span className="font-medium">{TABS.find((t) => t[0] === tab)?.[1]}</span>
          <Link href="/sign-in" className="hit grid h-8 place-items-center rounded-[8px] bg-accent px-3 text-[13px] font-medium text-bg">
            New shift
          </Link>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {tab === "signups" && <SignupsScreen shifts={data.shifts} signups={data.signups} />}
          {tab === "review" && <ReviewScreen signups={data.signups.filter((r) => needsReview(r.attendance))} decided={decided} onDecide={(id, v) => setDecided((d) => (v ? { ...d, [id]: v } : Object.fromEntries(Object.entries(d).filter(([k]) => k !== id))))} />}
          {tab === "students" && <StudentsScreen students={data.students} goal={data.goal} />}
        </div>
      </div>
    </div>
  );
}

function SignupsScreen({ shifts, signups }: { shifts: ShiftWithCounts[]; signups: SignupRow[] }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("Upcoming");
  const [open, setOpen] = useState<string | null>(shifts[0]?.id ?? null);
  const today = shifts[0]?.date ?? "";
  const rows = shifts
    .filter((s) => (filter === "All" ? true : filter === "Upcoming" ? s.date >= today : signups.some((r) => r.shiftId === s.id && needsReview(r.attendance))))
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  return (
    <>
      <div className="flex gap-1 px-4 py-2">
        {FILTERS.map((f) => (
          // token-ok: filter pills are plain buttons in a preview
          <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className={cn("hit h-7 rounded-[8px] px-3 text-ink-2 transition-colors hover:bg-black/[0.04]", filter === f && "bg-black/[0.06] font-medium text-ink")}>
            {f}
          </button>
        ))}
      </div>
      {rows.map((s) => {
        const isOpen = open === s.id;
        return (
          <section key={s.id} className="border-t border-line">
            <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : s.id)} className="hit flex min-h-10 w-full items-center gap-3 bg-panel px-4 py-2 text-left hover:bg-black/[0.03]">
              <span className="font-medium">{s.title}</span>
              <span className="hidden text-ink-2 sm:inline">
                {dayShort(s.date)} {range(s.start, s.end)}
              </span>
              <span className="ml-auto text-ink-2">
                {s.filled}/{s.capacity}
              </span>
            </button>
            {isOpen && signups.filter((r) => r.shiftId === s.id).map((r) => <SignupLine key={r.id} r={r} />)}
          </section>
        );
      })}
    </>
  );
}

function SignupLine({ r }: { r: SignupRow }) {
  const here = r.attendance === "here" || r.attendance === "present";
  return (
    <div className="flex h-10 items-center gap-3 border-t border-line px-4">
      <span className="min-w-0 flex-1 truncate">{r.student.name}</span>
      <span className="hidden w-12 text-ink-2 sm:block">{r.student.grade}</span>
      <span className="hidden w-28 text-ink-2 sm:block">{r.checkedIn ? `${clock(r.checkedIn)} – ${r.checkedOut ? clock(r.checkedOut) : "—"}` : "—"}</span>
      <span className="flex w-28 items-center gap-2 text-ink-2">
        <span className={cn("grid size-4 shrink-0 place-items-center rounded-full border", here ? "border-ok bg-ok text-bg" : "border-ink-3")}>{here && <Check size={11} strokeWidth={3} />}</span>
        {r.slot === "waitlist" ? `Waitlist ${r.waitlistPosition}` : STATUS[r.attendance]}
      </span>
    </div>
  );
}
