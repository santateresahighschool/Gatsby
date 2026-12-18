"use client";

import { useEffect, useMemo, useOptimistic, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { Glyph, type GlyphState } from "@/ui/glyph";
import { Button } from "@/ui/button";
import { Sheet } from "@/ui/drawer";
import { toast } from "@/ui/toast";
import { useSchoolClock } from "@/lib/school-clock";
import { addDays, clock, range, weekdayShort } from "@/lib/time";
import { buzz } from "@/lib/device";
import { cn } from "@/lib/cn";
import type { ShiftWithCounts } from "@/db";
import { CalendarButton } from "@/features/reminders/calendar-button";
import { useFlag } from "@/features/settings/use-flags";
import { ThreadArc } from "@/ui/wordmark";
import { drop, signUp, type DropResult, type SignUpResult } from "./actions";
import { ordinal, retryable, say, type Reason } from "./errors";
import { FLUSH_SHEET, dayHeading } from "./fmt";
import { Header, Pills } from "./header";

type Entry = { id?: string; slot: "confirmed" | "waitlist"; position?: number };
type Mine = Record<string, Entry>;
type Patch = { shiftId: string; entry: Entry | null };
type Failure = { shiftId: string; reason: Reason; retry?: () => void };

// A write that has not answered in 8 seconds is treated as offline; the request id keeps a late answer harmless.
const LIMIT = 8000;
const within = <T,>(p: Promise<T>, fallback: T) => Promise.race([p, new Promise<T>((r) => setTimeout(() => r(fallback), LIMIT))]);

const onlineSub = (l: () => void) => {
  window.addEventListener("online", l);
  window.addEventListener("offline", l);
  return () => {
    window.removeEventListener("online", l);
    window.removeEventListener("offline", l);
  };
};
const useOnline = () => useSyncExternalStore(onlineSub, () => navigator.onLine, () => true);

// The spinner shows only once a save has taken 200ms (DESIGN.md motion rules).
function useLate(key: string | null) {
  const [late, setLate] = useState<string | null>(null);
  useEffect(() => {
    if (!key) return;
    const t = setTimeout(() => setLate(key), 200);
    return () => clearTimeout(t);
  }, [key]);
  return key !== null && late === key;
}

// The phone's share sheet with a link that opens this shift; where there is none, the link is copied.
async function share(s: ShiftWithCounts) {
  const url = `${location.origin}/shifts?open=${s.id}`;
  try {
    if (navigator.share) return await navigator.share({ title: s.title, url });
    await navigator.clipboard.writeText(url);
    toast("Link copied");
  } catch {}
}

const overlaps = (a: ShiftWithCounts, b: ShiftWithCounts) => a.id !== b.id && a.date === b.date && a.start < b.end && b.start < a.end;

export function ShiftsView({ shifts, mine: initial, openId: first }: { shifts: ShiftWithCounts[]; mine: Mine; openId?: string }) {
  const sc = useSchoolClock();
  const waitlist = useFlag("waitlist");
  const [tab, setTab] = useState<"upcoming" | "mine">("upcoming");
  const [mine, patch] = useOptimistic(initial, (cur: Mine, { shiftId, entry }: Patch): Mine => {
    const next = { ...cur };
    if (entry) next[shiftId] = entry;
    else delete next[shiftId];
    return next;
  });
  const [openId, setOpenId] = useState<string | null>(first ?? null);
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState<Failure | null>(null);
  const [, startTransition] = useTransition();
  const online = useOnline();
  const late = useLate(busy);
  // One request id per shift until a write settles, so a double tap or a Retry lands once.
  const requests = useRef(new Map<string, string>());
  const requestFor = (id: string) => requests.current.get(id) ?? (requests.current.set(id, crypto.randomUUID()), requests.current.get(id)!);
  const openRef = useRef(openId);
  useEffect(() => {
    openRef.current = openId;
  }, [openId]);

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

  // When the first day with shifts is not today, say so and what is open then.
  const [firstDate, firstItems] = days[0] ?? [];
  const openFirst = firstItems?.filter((s) => !state(s).m && state(s).left > 0).length ?? 0;
  const idle = tab === "upcoming" && firstDate && firstDate > sc.now().date ? `Nothing today.${openFirst ? ` ${openFirst} open ${firstDate === addDays(sc.now().date, 1) ? "tomorrow" : weekdayShort(firstDate)}` : ""}` : null;

  const open = shifts.find((s) => s.id === openId);
  const glyph = (s: ShiftWithCounts): GlyphState => {
    const { m, left, filled } = state(s);
    if (m?.slot === "confirmed") return "mine";
    if (m?.slot === "waitlist") return "waitlist";
    if (left <= 0) return "full";
    return filled > 0 ? "filling" : "open";
  };

  const when = (s: ShiftWithCounts) => `${sc.dayLabel(s.date).replace("Today, ", "")} ${clock(s.start)}`;
  const clashOf = (s: ShiftWithCounts) => (mine[s.id] ? undefined : shifts.find((o) => mine[o.id] && overlaps(o, s)));

  // A failure shows in the sheet when it is open on that shift, otherwise as a toast.
  function fail(s: ShiftWithCounts, reason: Reason, retry?: () => void) {
    if (openRef.current === s.id) setFailed({ shiftId: s.id, reason, retry: retryable(reason) ? retry : undefined });
    else toast(reason === "error" || reason === "offline" ? say(reason) : say(reason, clashOf(s)?.title));
  }

  function join(s: ShiftWithCounts, want: "confirmed" | "waitlist", undoOf?: "confirmed") {
    if (busy) return;
    const requestId = requestFor(s.id);
    setFailed(null);
    setBusy(s.id);
    startTransition(async () => {
      patch({ shiftId: s.id, entry: want === "confirmed" ? { slot: "confirmed" } : { slot: "waitlist", position: s.waitlist + 1 } });
      const res: SignUpResult = navigator.onLine ? await within(signUp(s.id, requestId, want), { ok: false, reason: "offline" }) : { ok: false, reason: "offline" };
      setBusy(null);
      if (!res.ok) {
        if (!retryable(res.reason)) requests.current.delete(s.id);
        return fail(s, res.reason, () => join(s, want, undoOf));
      }
      requests.current.delete(s.id);
      buzz();
      const place = ordinal(res.place ?? s.waitlist + 1);
      const undo = () => leave(s, res.signupId, res.slot);
      if (res.slot === "confirmed") toast(`You're in · ${when(s)}`, undo);
      else if (undoOf || res.tookLast) toast(`${undoOf ? "Spot was taken" : "Someone took the last spot"}. You're on the waitlist, ${place}.`, undo);
      else toast(`You're on the waitlist, ${place}`, undo);
    });
  }

  function leave(s: ShiftWithCounts, signupId: string | undefined, slot: "confirmed" | "waitlist") {
    if (busy || !signupId) return;
    setFailed(null);
    setBusy(s.id);
    if (openRef.current === s.id) setOpenId(null);
    startTransition(async () => {
      patch({ shiftId: s.id, entry: null });
      const res: DropResult = navigator.onLine ? await within(drop(signupId), { ok: false, reason: "offline" }) : { ok: false, reason: "offline" };
      setBusy(null);
      if (!res.ok) return void toast(res.reason === "error" ? "Couldn't drop. Try again." : say(res.reason));
      requests.current.delete(s.id);
      toast("Dropped", () => join(s, slot, slot === "confirmed" ? "confirmed" : undefined));
    });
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
            <p className="text-ink-2">{tab === "mine" ? "No signups yet." : "No shifts yet."}</p>
            {tab === "mine" && (
              <Button size="lg" variant="primary" className="mt-4 w-auto" onClick={() => setTab("upcoming")}>
                See Upcoming
              </Button>
            )}
          </div>
        )}
        {idle && <p className="num pt-4 text-ink-2">{idle}</p>}
        <div className="min-[900px]:grid min-[900px]:grid-cols-2 min-[900px]:items-start min-[900px]:gap-x-16">
        {days.map(([date, items]) => (
          <section key={date}>
            <h2 className="sticky top-0 z-10 bg-bg pt-6 pb-1 font-medium text-ink-3 min-[900px]:pt-8">{dayHeading(date, sc.tz)}</h2>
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
                      m?.slot === "confirmed" ? "text-accent" : full || m ? "text-ink-3" : left <= 3 ? "text-warn" : "text-ink-2",
                    )}
                  >
                    {m?.slot === "confirmed" ? "You're in" : m ? `Waitlist ${m.position ? ordinal(m.position) : ""}`.trim() : full ? (waitlist ? "Waitlist" : "Full") : `${left} left`}
                  </span>
                </button>
              );
            })}
          </section>
        ))}
        </div>
      </div>

      <Sheet open={!!open} onOpenChange={(v) => {
          if (v) return;
          setOpenId(null);
          setFailed(null);
        }} title={open?.title ?? "Shift"} className={FLUSH_SHEET}>
        {open && (
          <div>
            <div className="flex items-start justify-between gap-4">
              <h2 className="display text-[20px] leading-[26px]">{open.title}</h2>
              <button type="button" onClick={() => share(open)} className="-mt-3 -mr-2 flex h-11 shrink-0 items-center px-2 font-medium text-accent">
                Share
              </button>
            </div>
            <dl className="num mt-5 mb-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2.5">
              <dt className="text-ink-3">When</dt>
              <dd>
                {sc.dayLabel(open.date).replace("Today, ", "")}, {range(open.start, open.end)}
              </dd>
              <dt className="text-ink-3">Where</dt>
              <dd>{open.location}</dd>
              <dt className="text-ink-3">Credit</dt>
              <dd>{open.creditRule === "actual" ? "Actual time" : "Fixed hours"}</dd>
              <dt className="text-ink-3">Spots</dt>
              <dd>
                {state(open).m?.slot === "waitlist"
                  ? `Waitlist: you're ${ordinal(state(open).m?.position ?? 1)}`
                  : `${Math.max(0, state(open).left)} of ${open.capacity} left`}
              </dd>
            </dl>
            <SheetAction
              shift={open}
              entry={state(open).m}
              left={state(open).left}
              waitlist={waitlist}
              online={online}
              pending={busy === open.id}
              late={late && busy === open.id}
              clash={clashOf(open)}
              failure={failed?.shiftId === open.id ? failed : null}
              onJoin={(want) => join(open, want)}
              onLeave={(id, slot) => leave(open, id, slot)}
            />
          </div>
        )}
      </Sheet>
    </>
  );
}

function SheetAction({
  shift,
  entry,
  left,
  waitlist,
  online,
  pending,
  late,
  clash,
  failure,
  onJoin,
  onLeave,
}: {
  shift: ShiftWithCounts;
  entry?: Entry;
  left: number;
  waitlist: boolean;
  online: boolean;
  pending: boolean;
  late: boolean;
  clash?: ShiftWithCounts;
  failure: Failure | null;
  onJoin: (want: "confirmed" | "waitlist") => void;
  onLeave: (signupId: string | undefined, slot: "confirmed" | "waitlist") => void;
}) {
  const line = failure ? say(failure.reason, clash?.title) : clash ? say("overlap", clash.title) : null;
  const spin = late ? <ThreadArc className="size-5" /> : null;
  let button: React.ReactNode;
  if (entry) {
    button = (
      <Button size="lg" variant="outline" disabled={pending || !online || !entry.id} onClick={() => onLeave(entry.id, entry.slot)}>
        {spin}
        {!online ? "Offline" : entry.slot === "waitlist" ? "Leave waitlist" : "Drop"}
      </Button>
    );
  } else if (failure?.retry) {
    button = (
      <Button size="lg" variant="primary" disabled={pending || !online} onClick={failure.retry}>
        {spin}
        {online ? "Retry" : "Offline"}
      </Button>
    );
  } else {
    const full = left <= 0;
    const label = !online ? "Offline" : !full ? "Sign up" : waitlist ? `Join waitlist · you'd be ${ordinal(shift.waitlist + 1)}` : "Full";
    button = (
      <Button size="lg" variant="primary" disabled={pending || !online || !!clash || (full && !waitlist)} onClick={() => onJoin(full ? "waitlist" : "confirmed")}>
        {spin}
        {label}
      </Button>
    );
  }
  return (
    <>
      {entry?.slot === "confirmed" && entry.id && <CalendarButton shift={shift} />}
      {line && (
        <p role="alert" className="mb-3 text-ink-2">
          {line}
        </p>
      )}
      {button}
    </>
  );
}
