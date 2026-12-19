"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { Duty } from "@/db/duties";
import { Button } from "@/ui/button";
import { Sheet } from "@/ui/drawer";
import { toast } from "@/ui/toast";
import { useSchoolClock } from "@/lib/school-clock";
import { Header } from "@/features/student/header";
import { useHotkeys } from "@/features/teacher/use-hotkeys";
import { dropDuty, undoDrop } from "./actions";
import { DutyRow, NextCard } from "./duty-card";
import { STAFF_SHEET, ShiftSheet, when } from "./shift-sheet";
import { omit, undoLast, write } from "./use-save";

const GRACE = 5 * 60_000;

// Inside the cutoff, a confirmed duty needs a reason to drop unless it was first claimed under 5 minutes ago (mirrors _staff_late).
const isLate = (d: Duty, cutoffHours: number) =>
  d.slot === "confirmed" && (d.redrop || Date.now() - Date.parse(d.claimedAt) > GRACE) && Date.parse(d.startsAt) - Date.now() < cutoffHours * 3_600_000;

export function DutiesView({ duties, cutoffHours, open }: { duties: Duty[]; cutoffHours: number; open: { week: number; month: number } | null }) {
  const sc = useSchoolClock();
  const [gone, setGone] = useState<Record<string, true>>({});
  // After Undo the duty comes back as a new signup; later drops must use the new id.
  const [swap, setSwap] = useState<Record<string, Pick<Duty, "id" | "slot" | "claimedAt" | "redrop">>>({});
  const [ask, setAsk] = useState<Duty | null>(null);
  const [reason, setReason] = useState("");
  const [peek, setPeek] = useState<Duty | null>(null);
  const [sel, setSel] = useState<string | null>(null);

  const list = useMemo(
    () => duties.map((d) => (swap[d.id] ? { ...d, ...swap[d.id], id: d.id } : d)).filter((d) => !gone[d.id]),
    [duties, swap, gone],
  );
  const next = list.find((d) => d.slot === "confirmed");
  const rest = list.filter((d) => d !== next);
  const days = useMemo(() => {
    const m = new Map<string, Duty[]>();
    rest.forEach((d) => m.set(d.date, [...(m.get(d.date) ?? []), d]));
    return [...m.entries()];
  }, [rest]);

  function drop(d: Duty, why?: string) {
    const late = isLate(d, cutoffHours);
    setPeek(null);
    if (late && !why) return void (setReason(""), setAsk(d));
    const signupId = swap[d.id]?.id ?? d.id;
    void write({
      label: late ? "Dropped. The admins were told." : "Dropped",
      apply: () => setGone((g) => ({ ...g, [d.id]: true })),
      revert: () => setGone((x) => omit(x, d.id)),
      commit: () => dropDuty(signupId, why),
      undoCommit: async () => {
        const r = await undoDrop(signupId, crypto.randomUUID());
        if (r.ok) setSwap((s) => ({ ...s, [d.id]: { id: r.signup.id, slot: r.signup.slot, claimedAt: new Date().toISOString(), redrop: true } }));
        return r;
      },
      fail: (error) => {
        if (error === "reason_required") return void (setReason(""), setAsk(d));
        if (error === "signup_not_found") return void setGone((g) => ({ ...g, [d.id]: true }));
        if (error === "shift_started") return void toast("Started. Talk to an admin.");
        toast(error === "offline" ? "Not saved. You're offline." : "Not saved");
      },
    });
  }

  const flat = [next, ...days.flatMap(([, xs]) => xs)].filter((d): d is Duty => !!d).map((d) => d.id);
  const move = (dir: number) => {
    if (!flat.length) return;
    const i = sel ? flat.indexOf(sel) : -1;
    const id = flat[Math.max(0, Math.min(flat.length - 1, i < 0 ? 0 : i + dir))];
    setSel(id);
    document.querySelector(`[data-row="${id}"]`)?.scrollIntoView({ block: "nearest" });
  };
  useHotkeys({
    w: () => move(-1),
    s: () => move(1),
    enter: () => setPeek(list.find((d) => d.id === sel) ?? null),
    z: undoLast,
    "mod+z": (e) => (e.preventDefault(), undoLast()),
  });

  return (
    <>
      <Header title="Duties" />
      <div className="px-5">
        {next && (
          <div data-row={next.id} className={sel === next.id ? "rounded-sheet ring-2 ring-accent ring-offset-2" : undefined}>
            <NextCard d={next} onDrop={() => drop(next)} onOpen={() => setPeek(next)} />
          </div>
        )}
        {days.map(([date, items]) => (
          <section key={date}>
            <h2 className="sticky top-0 z-10 bg-bg pt-6 pb-1 font-medium text-ink-3">{sc.dayLabel(date)}</h2>
            {items.map((d) => (
              <DutyRow key={d.id} d={d} selected={sel === d.id} onOpen={() => setPeek(d)} />
            ))}
          </section>
        ))}
        {list.length === 0 && (
          <div className="pt-12">
            {open && (open.week || open.month) ? (
              <>
                <p className="text-ink-2">{open.week ? `${open.week} open this week.` : `${open.month} open in the next 30 days.`}</p>
                <Link
                  href={open.week ? "/duties/open?chip=week" : "/duties/open"}
                  className="mt-4 inline-flex h-[52px] items-center rounded-sheet bg-accent px-5 font-medium text-white"
                >
                  See Open
                </Link>
              </>
            ) : (
              <p className="text-ink-2">No duties posted yet. When your adviser adds shifts for staff, you sign up for them here.</p>
            )}
          </div>
        )}
      </div>

      <ShiftSheet shift={peek && { ...peek, id: peek.shiftId }} onClose={() => setPeek(null)}>
        {peek && (
          <Button size="lg" variant="outline" onClick={() => drop(peek)}>
            {peek.slot === "waitlist" ? "Leave waitlist" : "Drop"}
          </Button>
        )}
      </ShiftSheet>

      <Sheet open={!!ask} onOpenChange={(v) => !v && setAsk(null)} title="Drop" className={STAFF_SHEET}>
        {ask && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!reason.trim()) return;
              const d = ask;
              setAsk(null);
              drop(d, reason.trim());
            }}
          >
            <h2 className="display text-[20px] leading-[26px]">
              Drop {ask.role}, {when(ask.date, ask.start)}
            </h2>
            <input
              autoFocus
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={200}
              placeholder="Reason"
              aria-label="Reason"
              className="mt-5 h-[52px] w-full rounded-control border border-line bg-bg px-4 text-[16px] outline-none placeholder:text-ink-3 focus-visible:ring-2 focus-visible:ring-accent"
            />
            <Button type="submit" size="lg" variant="primary" className="mt-4" disabled={!reason.trim()}>
              I can&apos;t make it
            </Button>
          </form>
        )}
      </Sheet>
    </>
  );
}
