"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { OpenShift, Slot } from "@/db/duties";
import { Button } from "@/ui/button";
import { Glyph, type GlyphState } from "@/ui/glyph";
import { toast } from "@/ui/toast";
import { cn } from "@/lib/cn";
import { addDays, range, weekStart } from "@/lib/time";
import { useSchoolClock } from "@/lib/school-clock";
import { Header } from "@/features/student/header";
import { ordinal } from "@/features/student/errors";
import { useFlag } from "@/features/settings/use-flags";
import { useHotkeys } from "@/features/teacher/use-hotkeys";
import { claimShift, dropDuty } from "./actions";
import { ShiftSheet, when } from "./shift-sheet";
import { omit, undoLast, write } from "./use-save";

type Mine = { id?: string; slot: Slot; position: number | null } | null;
type Stop = { kind: "retry" } | { kind: "closed" } | { kind: "full" } | { kind: "clash"; title: string };
type Row = OpenShift & { mineNow: Mine; filledNow: number; stop: Stop | null };

// Leading words that name the team or season, not the kind of night ("JV Basketball" is Basketball).
const SKIP = new Set(["jv", "varsity", "frosh", "freshman", "boys", "girls", "boys'", "girls'", "home", "senior", "junior", "fall", "winter", "spring", "the"]);
export const family = (title: string) => title.split(/\s+/).find((w) => !SKIP.has(w.toLowerCase())) ?? title;

const place = (n: number) => (n === 1 ? "first" : n === 2 ? "second" : n === 3 ? "third" : ordinal(n));

export function OpenView({ shifts, title = "Open" }: { shifts: OpenShift[]; title?: string }) {
  const sc = useSchoolClock();
  const params = useSearchParams();
  const chip = params.get("chip") ?? "all";
  const openId = params.get("s");
  const waitlist = useFlag("waitlist");
  const [over, setOver] = useState<Record<string, Mine>>({});
  const [stops, setStops] = useState<Record<string, Stop>>({});
  const [sel, setSel] = useState<string | null>(null);
  const pushed = useRef(false);
  // One request id per shift until a claim settles, so a double tap or a Retry lands once.
  const requests = useRef(new Map<string, string>());
  const requestFor = (id: string) => requests.current.get(id) ?? (requests.current.set(id, crypto.randomUUID()), requests.current.get(id)!);

  const rows: Row[] = useMemo(
    () =>
      shifts.map((s) => {
        const mineNow = s.id in over ? over[s.id] : s.mine;
        const filledNow = s.filled - (s.mine?.slot === "confirmed" ? 1 : 0) + (mineNow?.slot === "confirmed" ? 1 : 0);
        const stop = stops[s.id] ?? (mineNow ? null : s.closed ? { kind: "closed" as const } : s.clash ? { kind: "clash" as const, title: s.clash } : null);
        return { ...s, mineNow, filledNow, stop };
      }),
    [shifts, over, stops],
  );

  const weekEnd = addDays(weekStart(sc.now().date), 6);
  const families = useMemo(() => [...new Set(shifts.map((s) => family(s.title)))].sort(), [shifts]);
  const chips = [
    { id: "all", label: "All" },
    ...(shifts.some((s) => s.paid) ? [{ id: "paid", label: "Paid" }] : []),
    { id: "week", label: "This week" },
    ...(families.length > 1 ? families.map((f) => ({ id: f.toLowerCase(), label: f })) : []),
  ];
  const shown = rows.filter((s) =>
    chip === "paid" ? s.paid : chip === "week" ? s.date <= weekEnd : chip === "all" ? true : family(s.title).toLowerCase() === chip,
  );
  const days = useMemo(() => {
    const m = new Map<string, Row[]>();
    shown.forEach((s) => m.set(s.date, [...(m.get(s.date) ?? []), s]));
    return [...m.entries()];
  }, [shown]);
  const flat = days.flatMap(([, xs]) => xs.map((s) => s.id));
  const open = rows.find((s) => s.id === openId) ?? null;

  // The chip and the open sheet live in the URL, so Back closes the sheet and keeps the chip and the scroll.
  const url = (next: { chip?: string; s?: string | null }) => {
    const q = new URLSearchParams(params.toString());
    const c = next.chip ?? chip;
    if (c === "all") q.delete("chip");
    else q.set("chip", c);
    const s = next.s === undefined ? openId : next.s;
    if (s) q.set("s", s);
    else q.delete("s");
    const str = q.toString();
    return str ? `?${str}` : location.pathname;
  };
  const setChip = (c: string) => window.history.replaceState(null, "", url({ chip: c }));
  const show = (id: string) => {
    pushed.current = true;
    window.history.pushState(null, "", url({ s: id }));
  };
  const hide = () => {
    if (pushed.current) {
      pushed.current = false;
      window.history.back();
    } else window.history.replaceState(null, "", url({ s: null }));
  };

  function claim(s: Row) {
    if (s.mineNow?.slot === "confirmed" && !s.mineNow.id) return;
    const requestId = requestFor(s.id);
    const full = s.filledNow >= s.capacity;
    const clashOf = () => rows.find((o) => o.id !== s.id && o.mineNow && o.date === s.date && o.start < s.end && s.start < o.end)?.role;
    void write({
      label: (r) =>
        r.signup.slot === "confirmed"
          ? `On ${s.role}, ${when(s.date, s.start)}`
          : full
            ? `On the waitlist, ${place(r.signup.position ?? 1)} in line`
            : `Taken a moment ago. You're ${place(r.signup.position ?? 1)} in line.`,
      apply: () => {
        setStops((x) => omit(x, s.id));
        setOver((o) => ({ ...o, [s.id]: full ? { slot: "waitlist", position: s.waitlist + 1 } : { slot: "confirmed", position: null } }));
      },
      revert: () => setOver((x) => omit(x, s.id)),
      commit: async () => {
        const r = await claimShift(s.id, requestId);
        if (r.ok || !["offline", "error"].includes(r.error)) requests.current.delete(s.id);
        if (!r.ok) return r;
        // With waitlists off, a place in line is not a promise anyone can keep; give it back and say Full.
        if (r.signup.slot === "waitlist" && !waitlist) {
          await dropDuty(r.signup.id);
          return { ok: false as const, error: "shift_full" };
        }
        setOver((o) => ({ ...o, [s.id]: r.signup }));
        return r;
      },
      undoCommit: (r) => dropDuty(r.signup.id),
      fail: (error) => {
        const stop: Stop =
          error === "overlap" ? { kind: "clash", title: s.clash ?? clashOf() ?? "another duty" }
          : error === "shift_closed" || error === "shift_started" ? { kind: "closed" }
          : error === "shift_full" ? { kind: "full" }
          : { kind: "retry" };
        setStops((x) => ({ ...x, [s.id]: stop }));
        if (stop.kind === "full") toast("Someone just took it.");
        else if (stop.kind === "retry") toast.error(error === "offline" ? "Not saved. You're offline." : "Not saved", { retry: () => claim(s) });
      },
    });
  }

  const move = (d: number) => {
    if (!flat.length) return;
    const i = sel ? flat.indexOf(sel) : -1;
    const next = flat[Math.max(0, Math.min(flat.length - 1, i < 0 ? 0 : i + d))];
    setSel(next);
    document.querySelector(`[data-row="${next}"]`)?.scrollIntoView({ block: "nearest" });
  };
  const current = rows.find((s) => s.id === sel);
  useHotkeys({
    w: () => move(-1),
    s: () => move(1),
    enter: () => sel && show(sel),
    c: () => current && canClaim(current, waitlist) && claim(current),
    z: undoLast,
    "mod+z": (e) => (e.preventDefault(), undoLast()),
  });

  useEffect(() => {
    const onPop = () => (pushed.current = false);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  return (
    <>
      <Header title={title} />
      {shifts.length > 1 && (
        <div className="flex gap-1 overflow-x-auto px-4 pt-3 pb-1 [scrollbar-width:none] lg:flex-wrap">
          {chips.map((c) => (
            <button
              key={c.id}
              aria-pressed={chip === c.id}
              onClick={() => setChip(c.id)}
              className={cn(
                "h-11 shrink-0 rounded-full px-4 text-[16px] font-medium transition-colors duration-150",
                chip === c.id ? "bg-panel text-ink" : "text-ink-3",
              )}
            >
              {c.label}
            </button>
          ))}
        </div>
      )}
      <div className="px-5">
        {days.length === 0 && <p className="pt-12 text-ink-2">{shifts.length ? "Nothing open for this chip." : "Nothing open right now."}</p>}
        {days.map(([date, items]) => (
          <section key={date}>
            <h2 className="sticky top-0 z-10 bg-bg pt-6 pb-1 font-medium text-ink-3">{sc.dayLabel(date)}</h2>
            {items.map((s) => (
              <OpenRow key={s.id} s={s} waitlist={waitlist} selected={sel === s.id} onOpen={() => show(s.id)} onClaim={() => claim(s)} />
            ))}
          </section>
        ))}
      </div>
      <ShiftSheet
        shift={open && { ...open, spots: `${Math.min(open.filledNow, open.capacity)} of ${open.capacity}${open.waitlist ? `, ${open.waitlist} waiting` : ""}` }}
        onClose={hide}
      >
        {open && <SheetAction s={open} waitlist={waitlist} onClaim={() => claim(open)} />}
      </ShiftSheet>
    </>
  );
}

const canClaim = (s: Row, waitlist: boolean) => !s.mineNow && (!s.stop || s.stop.kind === "retry") && (s.filledNow < s.capacity || waitlist);

// What sits at the right end of a row: the button, or the word that replaces it.
function status(s: Row, waitlist: boolean): { word?: string; tone?: string; button?: string; glyph: GlyphState } {
  if (s.mineNow?.slot === "confirmed") return { word: "You're on", tone: "text-accent", glyph: "mine" };
  if (s.mineNow) return { word: `Waitlist ${s.mineNow.position ?? ""}`.trim(), tone: "text-warn", glyph: "waitlist" };
  if (s.stop?.kind === "retry") return { button: "Retry", glyph: "open" };
  if (s.stop?.kind === "closed") return { word: "Closed", glyph: "done" };
  if (s.stop?.kind === "clash") return { word: `Clashes with ${s.stop.title}`, glyph: "absent" };
  if (s.stop?.kind === "full" || s.filledNow >= s.capacity) return waitlist ? { button: "Waitlist", glyph: "full" } : { word: "Full", glyph: "full" };
  return { button: "Claim", glyph: s.filledNow > 0 ? "filling" : "open" };
}

function OpenRow({ s, waitlist, selected, onOpen, onClaim }: { s: Row; waitlist: boolean; selected: boolean; onOpen: () => void; onClaim: () => void }) {
  const st = status(s, waitlist);
  const quiet = !st.button && !s.mineNow;
  // A clash names the other duty's role where the count would be, so the row never truncates it.
  const clash = s.stop?.kind === "clash" ? s.stop.title.split(" · ")[0] : null;
  return (
    <div
      data-row={s.id}
      className={cn("relative -mx-3 flex min-h-16 items-center gap-3 rounded-control px-3", selected && "bg-panel", quiet && "text-ink-3")}
    >
      <Glyph state={st.glyph} size={18} />
      <button onClick={onOpen} className="min-w-0 flex-1 text-left after:absolute after:inset-0 active:opacity-60">
        <span className="block truncate font-medium">
          {s.role}
          {s.paid && <span className="font-normal text-ink-3"> · Paid</span>}
        </span>
        <span className={cn("num block truncate", quiet ? "text-ink-3" : "text-ink-2")}>
          {range(s.start, s.end)} · {clash ? `Clashes with ${clash}` : `${Math.min(s.filledNow, s.capacity)} of ${s.capacity}`}
        </span>
      </button>
      {clash ? null : st.button ? (
        <Button
          size="md"
          variant={st.button === "Claim" || st.button === "Retry" ? "primary" : "outline"}
          className="relative z-10 h-11 w-auto min-w-24 shrink-0 rounded-full px-4 text-[15px]"
          title={st.button === "Claim" ? "Claim (C)" : undefined}
          onClick={onClaim}
        >
          {st.button}
        </Button>
      ) : (
        <span className={cn("max-w-[45%] shrink-0 truncate text-right font-medium", st.tone ?? "text-ink-3")}>{st.word}</span>
      )}
    </div>
  );
}

function SheetAction({ s, waitlist, onClaim }: { s: Row; waitlist: boolean; onClaim: () => void }) {
  const st = status(s, waitlist);
  if (st.button)
    return (
      <Button size="lg" variant="primary" onClick={onClaim}>
        {st.button === "Waitlist" ? `Join waitlist, ${place(s.waitlist + 1)} in line` : st.button}
      </Button>
    );
  return (
    <p role="status" className={cn("flex h-12 items-center justify-center rounded-control bg-panel font-medium", st.tone ?? "text-ink-2")}>
      {st.word}
    </p>
  );
}
