"use client";

import { useMemo, useState } from "react";
import { Glyph, type GlyphState } from "@/ui/glyph";
import { Button } from "@/ui/button";
import { Sheet } from "@/ui/drawer";
import { toast } from "@/ui/toast";
import { clock, dayLabel, range } from "@/lib/time";
import { cn } from "@/lib/cn";
import type { ShiftWithCounts } from "@/db";
import { CalendarButton } from "@/features/reminders/calendar-button";
import { useFlag } from "@/features/settings/use-flags";
import { FLUSH_SHEET } from "./fmt";
import { Header, Pills } from "./header";

type Mine = Record<string, { slot: "confirmed" | "waitlist"; position?: number }>;

export function ShiftsView({ shifts, mine: initial, openId: first }: { shifts: ShiftWithCounts[]; mine: Mine; openId?: string }) {
  const waitlist = useFlag("waitlist");
  const [tab, setTab] = useState<"upcoming" | "mine">("upcoming");
  const [mine, setMine] = useState<Mine>(initial);
  const [openId, setOpenId] = useState<string | null>(first ?? null);

  const list = useMemo(() => shifts.filter((s) => (tab === "mine" ? mine[s.id] : true)), [shifts, tab, mine]);
  const state = (s: ShiftWithCounts) => {
    const m = mine[s.id];
    const base = initial[s.id];
    const filled = s.filled - (base?.slot === "confirmed" ? 1 : 0) + (m?.slot === "confirmed" ? 1 : 0);
    return { m, filled, left: s.capacity - filled };
  };
  // Open shifts first within each day; full ones sink and go quiet.
  const days = useMemo(() => {
    const m = new Map<string, ShiftWithCounts[]>();
    list.forEach((s) => m.set(s.date, [...(m.get(s.date) ?? []), s]));
    const dead = (s: ShiftWithCounts) => (!mine[s.id] && s.capacity - (s.filled - (initial[s.id]?.slot === "confirmed" ? 1 : 0)) <= 0 ? 1 : 0);
    return [...m.entries()].map(([d, xs]) => [d, [...xs].sort((a, b) => dead(a) - dead(b) || a.start.localeCompare(b.start))] as const);
  }, [list, mine, initial]);

  const open = shifts.find((s) => s.id === openId);
  const glyph = (s: ShiftWithCounts): GlyphState => {
    const { m, left, filled } = state(s);
    if (m?.slot === "confirmed") return "mine";
    if (m?.slot === "waitlist") return "waitlist";
    if (left <= 0) return "full";
    return filled > 0 ? "filling" : "open";
  };

  function join(s: ShiftWithCounts) {
    const { left } = state(s);
    const entry = left > 0 ? { slot: "confirmed" as const } : { slot: "waitlist" as const, position: s.waitlist + 1 };
    setMine((p) => ({ ...p, [s.id]: entry }));
    if (left <= 0) setOpenId(null);
    toast(left > 0 ? `You're in for ${dayLabel(s.date).replace("Today, ", "")} ${clock(s.start)}` : "You're on the waitlist", () =>
      setMine((p) => {
        const { [s.id]: _, ...rest } = p;
        return rest;
      }),
    );
  }

  function leave(s: ShiftWithCounts) {
    const prev = mine[s.id];
    setMine((p) => {
      const { [s.id]: _, ...rest } = p;
      return rest;
    });
    setOpenId(null);
    toast("Signup cancelled", () => setMine((p) => ({ ...p, [s.id]: prev })));
  }

  return (
    <>
      <Header title="Shifts" />
      <Pills
        value={tab}
        onChange={setTab}
        items={[
          { id: "upcoming", label: "Upcoming" },
          { id: "mine", label: "Mine" },
        ]}
      />
      <div className="px-5">
        {days.length === 0 && (
          <div className="pt-10">
            <p className="text-ink-2">No shifts yet.</p>
            <Button size="lg" variant="primary" className="mt-4 w-auto" onClick={() => setTab("upcoming")}>
              See Upcoming
            </Button>
          </div>
        )}
        {days.map(([date, items]) => (
          <section key={date}>
            <h2 className="sticky top-0 z-10 bg-bg pt-6 pb-1 font-medium text-ink-3">{dayLabel(date)}</h2>
            {items.map((s) => {
              const { m, left } = state(s);
              const full = !m && left <= 0;
              return (
                <button
                  key={s.id}
                  onClick={() => setOpenId(s.id)}
                  className={cn("flex min-h-16 w-full items-center gap-3.5 text-left active:opacity-60", full && "text-ink-3")}
                >
                  <Glyph state={glyph(s)} size={18} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{s.title}</span>
                    <span className={cn("num block truncate", full ? "text-ink-3" : "text-ink-2")}>
                      {range(s.start, s.end)} · {s.location}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "num flex min-h-11 min-w-11 shrink-0 items-center justify-end font-medium",
                      m?.slot === "confirmed" ? "text-accent" : full || m ? "text-ink-3" : "text-ink-2",
                    )}
                  >
                    {m?.slot === "confirmed" ? "You're in" : m ? `Waitlist ${m.position ?? ""}`.trim() : full ? (waitlist ? "Waitlist" : "Full") : `${left} left`}
                  </span>
                </button>
              );
            })}
          </section>
        ))}
      </div>

      <Sheet open={!!open} onOpenChange={(v) => !v && setOpenId(null)} title={open?.title ?? "Shift"} className={FLUSH_SHEET}>
        {open && (
          <div>
            <h2 className="display text-[20px] leading-[26px]">{open.title}</h2>
            <dl className="num mt-5 mb-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5">
              <dt className="text-ink-3">When</dt>
              <dd>
                {dayLabel(open.date).replace("Today, ", "")}, {range(open.start, open.end)}
              </dd>
              <dt className="text-ink-3">Where</dt>
              <dd>{open.location}</dd>
              <dt className="text-ink-3">Credit</dt>
              <dd>{open.creditRule === "actual" ? "Actual time" : "Fixed hours"}</dd>
              <dt className="text-ink-3">Spots</dt>
              <dd>
                {Math.max(0, state(open).left)} of {open.capacity} left
              </dd>
            </dl>
            {state(open).m?.slot === "confirmed" && <CalendarButton shift={open} />}
            {state(open).m ? (
              <Button size="lg" variant="outline" onClick={() => leave(open)}>
                Cancel signup
              </Button>
            ) : (
              <Button size="lg" variant="primary" onClick={() => join(open)} disabled={!waitlist && state(open).left <= 0}>
                {state(open).left > 0 ? "Sign up" : waitlist ? "Join waitlist" : "Full"}
              </Button>
            )}
          </div>
        )}
      </Sheet>
    </>
  );
}
