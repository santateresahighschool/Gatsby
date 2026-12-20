"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useOptimistic, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { LogIn } from "lucide-react";
import { Glyph, type GlyphState } from "@/ui/glyph";
import { Button } from "@/ui/button";
import { Panel } from "@/ui/drawer";
import { toast } from "@/ui/toast";
import { useSchoolClock } from "@/lib/school-clock";
import { addDays, clock, range, weekdayShort } from "@/lib/time";
import { buzz } from "@/lib/device";
import { cn } from "@/lib/cn";
import type { ShiftWithCounts } from "@/db";
import type { MyAssignment } from "@/db/types";
import { offerReminders } from "@/features/reminders/remind-ask";
import { AskedOfYou } from "@/features/assignments/asked-of-you";
import { useFlag } from "@/features/settings/use-flags";
import { drop, signUp, switchSignup } from "./actions";
import { attempt, onNextOnline } from "./attempt";
import { ordinal, retryable, say, type Reason } from "./errors";
import { FLUSH_SHEET, clashLabel, dayHeading, lengthLabel } from "./fmt";
import { withoutOpen } from "./open-param";
import { ShiftDetail, type Entry, type Failure } from "./shift-detail";
import { Header, Pills } from "./header";
import { withinHorizon } from "./shift-facts";

type Mine = Record<string, Entry>;
type Patch = { shiftId: string; entry: Entry | null };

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

const overlaps = (a: ShiftWithCounts, b: ShiftWithCounts) => a.id !== b.id && a.date === b.date && a.start < b.end && b.start < a.end;

export function ShiftsView({ shifts, mine: initial, openId: first, gone = false, wasCancelled = false, asked = [], hiddenCount = 0, liveId }: { shifts: ShiftWithCounts[]; mine: Mine; openId?: string; gone?: boolean; wasCancelled?: boolean; asked?: MyAssignment[]; hiddenCount?: number; liveId?: string }) {
  const sc = useSchoolClock();
  const waitlist = useFlag("waitlist");
  const [tab, setTab] = useState<"upcoming" | "mine">("upcoming");
  const [mine, patch] = useOptimistic(initial, (cur: Mine, { shiftId, entry }: Patch): Mine => {
    const next = { ...cur };
    if (entry) next[shiftId] = entry;
    else delete next[shiftId];
    return next;
  });
  // The Upcoming list shows two weeks and opens up two more weeks at a time; Mine always shows everything.
  const [weeks, setWeeks] = useState(2);
  const [account, setAccount] = useState(false);
  const [openId, setOpenId] = useState<string | null>(first ?? null);
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState<Failure | null>(null);
  // The shift just signed up for, while its sheet stays open on what happens next.
  const [just, setJust] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const online = useOnline();
  const router = useRouter();
  const late = useLate(busy);
  // One request id per shift until a write settles, so a double tap or a Retry lands once.
  const requests = useRef(new Map<string, string>());
  const requestFor = (id: string) => requests.current.get(id) ?? (requests.current.set(id, crypto.randomUUID()), requests.current.get(id)!);
  const openRef = useRef(openId);
  useEffect(() => {
    openRef.current = openId;
    const clean = withoutOpen(location.href, openId);
    if (clean) history.replaceState(history.state, "", clean);
  }, [openId]);
  // A link to a shift that was cancelled, filled the list or has started says so once, instead of showing the list as if nothing was asked.
  const told = useRef(false);
  useEffect(() => {
    if (gone && !told.current) {
      told.current = true;
      toast(wasCancelled ? "That shift was cancelled" : "That shift is no longer open");
    }
  }, [gone, wasCancelled]);

  const cutoff = addDays(sc.now().date, weeks * 7 - 1);
  const wide = useMemo(() => shifts.filter((s) => (tab === "mine" ? mine[s.id] : !s.cancelled)), [shifts, tab, mine]);
  const list = useMemo(() => (tab === "mine" ? wide : withinHorizon(wide, cutoff, mine)), [wide, tab, cutoff, mine]);
  const later = wide.length - list.length;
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
  const idle = tab === "upcoming" && firstDate && firstDate > sc.now().date ? `No shifts today.${openFirst ? ` ${openFirst} open ${firstDate === addDays(sc.now().date, 1) ? "tomorrow" : `on ${weekdayShort(firstDate)}`}.` : ""}` : null;

  const open = shifts.find((s) => s.id === openId);
  // A confirmed place whose check-in window is open now, so the way in is on the list and not only the round button.
  const liveNow = liveId && mine[liveId]?.slot === "confirmed" ? shifts.find((s) => s.id === liveId) : undefined;
  const askedShifts = Object.fromEntries(shifts.map((s) => [s.id, { full: waitlist && !state(s).m && state(s).left <= 0 }]));
  const glyph = (s: ShiftWithCounts): GlyphState => {
    const { m, left, filled } = state(s);
    if (s.cancelled) return "full";
    if (m?.slot === "confirmed") return "mine";
    if (m?.slot === "waitlist") return "waitlist";
    if (left <= 0) return "full";
    return filled > 0 ? "filling" : "open";
  };

  const when = (s: ShiftWithCounts) => `${dayHeading(s.date, sc.tz)} ${clock(s.start, true)}`;
  const clashOf = (s: ShiftWithCounts) => (mine[s.id] ? undefined : shifts.find((o) => mine[o.id] && overlaps(o, s)));

  // A failure shows in the sheet when it is open on that shift, otherwise as a toast.
  function fail(s: ShiftWithCounts, reason: Reason, retry?: () => void) {
    if (openRef.current === s.id) setFailed({ shiftId: s.id, reason, retry: retryable(reason) ? retry : undefined });
    else toast(reason === "error" || reason === "offline" ? say(reason) : say(reason, clashOf(s) && clashLabel(clashOf(s)!)));
  }

  function join(s: ShiftWithCounts, want: "confirmed" | "waitlist", undoOf?: "confirmed") {
    if (busy) return;
    const requestId = requestFor(s.id);
    setFailed(null);
    setBusy(s.id);
    startTransition(async () => {
      patch({ shiftId: s.id, entry: want === "confirmed" ? { slot: "confirmed" } : { slot: "waitlist", position: s.waitlist + 1 } });
      const res = await attempt(() => signUp(s.id, requestId, want));
      setBusy(null);
      if (!res.ok) {
        if (!retryable(res.reason)) requests.current.delete(s.id);
        return fail(s, res.reason, () => join(s, want, undoOf));
      }
      requests.current.delete(s.id);
      buzz();
      // A confirmed spot keeps its sheet open on reminders and the calendar; there Done sits where Sign up was, so Drop never lands under the finger that just tapped. Anything else steps aside to the toast.
      const stay = res.slot === "confirmed" && openRef.current === s.id;
      if (stay) setJust(s.id);
      else if (openRef.current === s.id) setOpenId(null);
      const place = ordinal(res.place ?? s.waitlist + 1);
      const undo = () => leave(s, res.signupId, res.slot);
      if (res.slot === "confirmed") {
        if (!stay) {
          toast(`You're in · ${when(s)}`, undo);
          offerReminders();
        }
      } else if (undoOf || res.tookLast) toast(`${undoOf ? "Spot was taken" : "Someone took the last spot"}. You're on the waitlist, ${place}.`, undo);
      else toast(`You're on the waitlist, ${place}`, undo);
    });
  }

  function leave(s: ShiftWithCounts, signupId: string | undefined, slot: "confirmed" | "waitlist") {
    if (busy || !signupId) return;
    setFailed(null);
    setJust(null);
    setBusy(s.id);
    if (openRef.current === s.id) setOpenId(null);
    startTransition(async () => {
      patch({ shiftId: s.id, entry: null });
      const res = await attempt(() => drop(signupId));
      setBusy(null);
      // A drop that got no answer may still have landed, so Retry treats "already dropped" as done and the list is fetched again once the network is back.
      if (!res.ok && res.reason !== "signup_not_found") {
        if (retryable(res.reason)) onNextOnline(() => router.refresh());
        return void toast.error(res.reason === "error" ? "Couldn't drop. Try again." : say(res.reason), { retry: retryable(res.reason) ? () => leave(s, signupId, slot) : undefined });
      }
      requests.current.delete(s.id);
      toast("Dropped", () => join(s, slot, slot === "confirmed" ? "confirmed" : undefined));
    });
  }

  // Drop the clashing shift and take this one in one step; the database keeps the old shift if the new one fails.
  // `landing` is the place the new shift is taken in: confirmed, or the waitlist when an Undo restores a waitlist place.
  function swap(to: ShiftWithCounts, from: ShiftWithCounts, dropped: Entry, landing: "confirmed" | "waitlist" = "confirmed") {
    if (busy || !dropped.id) return;
    const back = landing === "waitlist";
    const requestId = back ? crypto.randomUUID() : requestFor(to.id);
    setFailed(null);
    setBusy(to.id);
    startTransition(async () => {
      patch({ shiftId: from.id, entry: null });
      patch({ shiftId: to.id, entry: back ? { slot: "waitlist", position: to.waitlist + 1 } : { slot: "confirmed" } });
      const res = await attempt(() => switchSignup(dropped.id!, to.id, requestId, back));
      setBusy(null);
      if (!res.ok) {
        if (!retryable(res.reason)) requests.current.delete(to.id);
        return fail(to, res.reason, () => swap(to, from, dropped, landing));
      }
      requests.current.delete(to.id);
      buzz();
      setJust(null);
      setOpenId(null);
      toast(`${back ? "Back on" : "Switched to"} ${to.title}`, () => swap(from, to, { id: res.signupId, slot: res.slot }, dropped.slot));
    });
  }

  return (
    <>
      <Header title="Shifts" install account={[account, setAccount]} />
      <Pills
        value={tab}
        onChange={setTab}
        items={[
          { id: "upcoming", label: "Upcoming" },
          { id: "mine", label: "Mine", count: shifts.filter((s) => mine[s.id]).length },
        ]}
      />
      <div className="px-5">
        {tab === "upcoming" && <AskedOfYou items={asked} shifts={askedShifts} onOpen={setOpenId} />}
        {days.length === 0 && (
          <div className="pt-10">
            <p className="text-ink-2">
              {tab === "mine" ? "No signups yet." : later > 0 ? `Nothing in the next ${weeks * 7} days.` : hiddenCount > 0 ? `${hiddenCount} ${hiddenCount === 1 ? "shift is" : "shifts are"} for other grades. Check your grade in Account.` : "No shifts yet. Your adviser hasn't posted any. Check back soon."}
            </p>
            {tab === "upcoming" && later === 0 && hiddenCount > 0 && (
              <Button size="lg" variant="primary" className="mt-4 w-auto" onClick={() => setAccount(true)}>
                Open Account
              </Button>
            )}
            {tab === "mine" && (
              <Button size="lg" variant="primary" className="mt-4 w-auto" onClick={() => setTab("upcoming")}>
                See Upcoming
              </Button>
            )}
          </div>
        )}
        {liveNow && (
          <Link href="/check-in" className="mt-4 flex min-h-14 items-center justify-between gap-3 rounded-sheet bg-accent px-4 py-3 font-medium text-white active:opacity-80">
            <span className="min-w-0 truncate">Check in now · {liveNow.title}</span>
            <LogIn size={20} strokeWidth={1.5} className="shrink-0" />
          </Link>
        )}
        {idle && <p className="num pt-4 text-ink-2">{idle}</p>}
        {days.map(([date, items]) => (
          <section key={date}>
            <h2 className="sticky top-0 z-10 bg-bg pt-6 pb-1 font-medium text-ink-3 min-[900px]:pb-3">{dayHeading(date, sc.tz)}</h2>
            <div className="min-[900px]:grid min-[900px]:grid-cols-3 min-[900px]:gap-3">
              {items.map((s) => {
                const { m, left } = state(s);
                const full = s.cancelled || (!m && left <= 0);
                // From 900px up a shift is a card, three per row; only a cancelled card is dimmed there, a full one stays readable.
                const dim = s.cancelled ? "text-ink-3" : "text-ink-3 min-[900px]:text-ink";
                return (
                  <button
                    key={s.id}
                    onClick={() => setOpenId(s.id)}
                    className={cn(
                      "flex min-h-16 w-full items-center gap-3.5 py-2 text-left active:opacity-60 max-[259px]:flex-wrap max-[259px]:gap-y-0 min-[900px]:min-h-0 min-[900px]:flex-col min-[900px]:items-stretch min-[900px]:justify-between min-[900px]:gap-4 min-[900px]:rounded-sheet min-[900px]:bg-panel min-[900px]:p-4 min-[900px]:transition-colors min-[900px]:hover:bg-hover",
                      full && dim,
                    )}
                  >
                    <span className="shrink-0 min-[900px]:hidden">
                      <Glyph state={glyph(s)} size={18} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 font-medium break-words">{s.title}</span>
                      <span className={cn("num flex min-w-0 gap-x-1 max-[359px]:flex-col", full ? (s.cancelled ? "text-ink-3" : "text-ink-3 min-[900px]:text-ink-2") : "text-ink-2")}>
                        <span className="shrink-0 whitespace-nowrap">{range(s.start, s.end)}</span>
                        <span className="shrink-0 whitespace-nowrap max-[899px]:hidden">· {lengthLabel(s.start, s.end)}</span>
                        {s.location && (
                          <span className="min-w-0 truncate min-[900px]:hidden">
                            <span className="max-[359px]:hidden">· </span>
                            {s.location}
                          </span>
                        )}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "num flex min-h-11 min-w-11 shrink-0 items-center justify-end font-medium max-[259px]:min-h-0 max-[259px]:basis-full max-[259px]:justify-start max-[259px]:pl-8 min-[900px]:min-h-0 min-[900px]:justify-start",
                        m?.slot === "confirmed" ? "text-accent" : full && !s.cancelled && !m ? "text-ink-3 min-[900px]:text-ink-2" : full || m ? "text-ink-3" : left <= 3 ? "text-warn-text" : "text-ink-2",
                      )}
                    >
                      {s.cancelled ? "Cancelled" : m?.slot === "confirmed" ? "You're in" : m ? `Waitlist ${m.position ? ordinal(m.position) : ""}`.trim() : full ? (waitlist ? <>Full&nbsp;·&nbsp;<span className="min-[900px]:hidden">Waitlist</span><span className="max-[899px]:hidden">Join waitlist</span></> : "Full") : `${left} left`}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
        {tab === "upcoming" && later > 0 && (
          <Button size="lg" variant="quiet" className="mt-4 w-auto" onClick={() => setWeeks((w) => w + 2)}>
            Show later shifts
          </Button>
        )}
        {tab === "upcoming" && hiddenCount > 0 && days.length > 0 && (
          <p className="pt-6 text-ink-3">
            {hiddenCount} more {hiddenCount === 1 ? "shift is" : "shifts are"} for other grades.
          </p>
        )}
      </div>

      <Panel open={!!open} onOpenChange={(v) => {
          if (v) return;
          setOpenId(null);
          setFailed(null);
          setJust(null);
        }} title={open?.title ?? "Shift"} className={FLUSH_SHEET}>
        {open && (
          <ShiftDetail
            shift={open}
            entry={state(open).m}
            left={state(open).left}
            waitlist={waitlist}
            online={online}
            pending={busy === open.id}
            late={late && busy === open.id}
            clash={clashOf(open)}
            failure={failed?.shiftId === open.id ? failed : null}
            just={just === open.id}
            onDone={() => {
              setOpenId(null);
              setJust(null);
            }}
            onSeeClash={setOpenId}
            onSwitch={clashOf(open) && mine[clashOf(open)!.id]?.id ? () => swap(open, clashOf(open)!, mine[clashOf(open)!.id]) : undefined}
            onJoin={(want) => join(open, want)}
            onLeave={(id, slot) => leave(open, id, slot)}
          />
        )}
      </Panel>
    </>
  );
}
