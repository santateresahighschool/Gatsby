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
import { Header, Pills } from "./header";

type Mine = Record<string, { slot: "confirmed" | "waitlist"; position?: number }>;

export function ShiftsView({ shifts, mine: initial }: { shifts: ShiftWithCounts[]; mine: Mine }) {
  const waitlist = useFlag("waitlist");
  const [tab, setTab] = useState<"upcoming" | "mine">("upcoming");
  const [mine, setMine] = useState<Mine>(initial);
  const [openId, setOpenId] = useState<string | null>(null);

  const list = useMemo(() => shifts.filter((s) => (tab === "mine" ? mine[s.id] : true)), [shifts, tab, mine]);
  const days = useMemo(() => {
    const m = new Map<string, ShiftWithCounts[]>();
    list.forEach((s) => m.set(s.date, [...(m.get(s.date) ?? []), s]));
    return [...m.entries()];
  }, [list]);

  const open = shifts.find((s) => s.id === openId);
  const state = (s: ShiftWithCounts) => {
    const m = mine[s.id];
    const base = initial[s.id];
    const filled = s.filled - (base?.slot === "confirmed" ? 1 : 0) + (m?.slot === "confirmed" ? 1 : 0);
    return { m, filled, left: s.capacity - filled };
  };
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
        {days.length === 0 && <p className="pt-10 text-[16px] text-ink-2">No shifts you signed up for. Browse Upcoming.</p>}
        {days.map(([date, items]) => (
          <section key={date}>
            <h2 className="sticky top-0 z-10 bg-bg pt-6 pb-1 text-[13px] font-medium text-ink-3">{dayLabel(date)}</h2>
            {items.map((s) => {
              const { m, left } = state(s);
              return (
                <button
                  key={s.id}
                  onClick={() => setOpenId(s.id)}
                  className="flex min-h-[64px] w-full items-center gap-3.5 text-left active:opacity-60"
                >
                  <Glyph state={glyph(s)} size={18} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{s.title}</span>
                    <span className="num block truncate text-[14px] text-ink-2">
                      {range(s.start, s.end)} · {s.location}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "num shrink-0 text-[14px] font-medium",
                      m?.slot === "confirmed" ? "text-accent" : left <= 0 || m ? "text-warn" : "text-ink-2",
                    )}
                  >
                    {m?.slot === "confirmed" ? "You're in" : m ? `Waitlist ${m.position ?? ""}`.trim() : left <= 0 ? "Full" : `${left} left`}
                  </span>
                </button>
              );
            })}
          </section>
        ))}
      </div>

      <Sheet open={!!open} onOpenChange={(v) => !v && setOpenId(null)} title={open?.title ?? "Shift"}>
        {open && (
          <div>
            <h2 className="display text-[24px] leading-8">{open.title}</h2>
            <dl className="num mt-5 mb-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5 text-[15px]">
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
