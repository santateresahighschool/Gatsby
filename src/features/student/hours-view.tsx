"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { HoursItem, HoursState } from "@/db";
import { Button } from "@/ui/button";
import { Panel } from "@/ui/drawer";
import { toast } from "@/ui/toast";
import { useSchoolClock } from "@/lib/school-clock";
import { cn } from "@/lib/cn";
import { dayShort, local } from "@/lib/time";
import { RemindToggle } from "@/features/reminders/remind-toggle";
import { useFlag } from "@/features/settings/use-flags";
import { askForHours, reportWrong } from "./actions";
import { attempt } from "./attempt";
import { useCountUp } from "./count-up";
import { FLUSH_SHEET } from "./fmt";
import { say } from "./errors";
import { Header } from "./header";
import { fmtHoursMinutes, goalLines, hoursHint, hoursParts, parseHours, waitingLabel } from "./hours-text";

const STATE: Record<HoursState, { label: string; color: string }> = {
  waiting: { label: "Waiting", color: "text-warn-text" },
  credited: { label: "Counted", color: "text-ok-text" },
  absent: { label: "Missed", color: "text-bad" },
  rejected: { label: "Not counted", color: "text-bad" },
};

const input = "h-[52px] rounded-control border border-line px-3 text-[16px] outline-none placeholder:text-ink-3 focus:border-accent";

export type NextOpen = { id: string; title: string; when: string; mine: boolean };

const ROW = "flex min-h-16 w-full items-center justify-between gap-4 py-2 text-left min-[900px]:-mx-3 min-[900px]:w-[calc(100%+24px)] min-[900px]:rounded-control min-[900px]:px-3";

function Row({ it, onTap, onAgain }: { it: HoursItem; onTap: (() => void) | null; onAgain?: () => void }) {
  const body = (
    <>
      <div className="min-w-0">
        <div className="line-clamp-2 break-words">{it.label}</div>
        <div className="num text-ink-3">
          <span className={STATE[it.state].color}>{it.state === "waiting" ? waitingLabel(it) : STATE[it.state].label}</span>
          {it.reported && <> <span className="whitespace-nowrap">{it.turnedDown ? "· Not changed" : "· Reported"}</span></>}{" "}
          <span className="whitespace-nowrap">· {dayShort(it.date)}</span>
        </div>
        {it.note && <p className="mt-1 break-words text-ink-2">{it.note}</p>}
        {onAgain && (
          <button onClick={onAgain} className="-ml-1 mt-1 flex min-h-11 items-center px-1 font-medium text-accent active:opacity-60">
            Send again<span className="sr-only"> for {it.label}</span>
          </button>
        )}
      </div>
      <span className="flex shrink-0 items-center gap-1">
        <span className={cn("num font-medium", (it.hours === null || it.state === "waiting" || it.state === "rejected") && "text-ink-3")}>{it.hours === null ? <><span aria-hidden>—</span><span className="sr-only">no hours</span></> : fmtHoursMinutes(it.hours)}</span>
        {onTap && <ChevronRight aria-hidden size={18} strokeWidth={1.5} className="shrink-0 text-ink-3" />}
      </span>
    </>
  );
  if (!onTap) return <div className={cn(ROW, (onAgain || it.note) && "items-start")}>{body}</div>;
  return (
    <button onClick={onTap} className={cn(ROW, "active:opacity-60 min-[900px]:transition-colors min-[900px]:hover:bg-panel")}>
      {body}
    </button>
  );
}

export function HoursView({ total, goal, term, items: initial, next, booked = 0 }: { total: number; goal: number; term: string; items: HoursItem[]; next: NextOpen | null; booked?: number }) {
  const requests = useFlag("hour_requests");
  const sc = useSchoolClock();
  const [added, setAdded] = useState<HoursItem[]>([]);
  const [reported, setReported] = useState<Set<string>>(new Set());
  const ask = useRef<{ key: string; id: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const items = [...added.filter((a) => !initial.some((i) => i.id === a.id)), ...initial.filter((i) => i.state !== "rejected" || !added.some((a) => a.label.trim().toLowerCase() === i.label.trim().toLowerCase())).map((i) => (reported.has(i.id) ? { ...i, reported: true } : i))];
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [wrong, setWrong] = useState<HoursItem | null>(null);
  const [note, setNote] = useState("");
  const [shown, setShown] = useState<Set<string>>(new Set());
  const counted = useCountUp(total);
  const { h: shownH, m: shownM } = hoursParts(counted);

  const current = items.filter((i) => i.term === term);
  // Hours not yet credited, drawn as a hatched stretch of the bar right after what is credited.
  const waiting = current.reduce((n, i) => n + (i.state === "waiting" ? (i.hours ?? 0) : 0), 0);
  const parsed = parseHours(amount);
  const prior = new Map<string, HoursItem[]>();
  items.filter((i) => i.term !== term).forEach((i) => prior.set(i.term, [...(prior.get(i.term) ?? []), i]));
  // Only a shift that has happened, is not credited and has not been reported can be disputed.
  const again = (it: HoursItem) => (requests && it.state === "rejected" ? () => { setLabel(it.label); setAmount(String(it.hours ?? "")); setProblem(null); setOpen(true); } : undefined);
  const tap = (it: HoursItem) => (requests && it.canReport && !it.reported ? () => setWrong(it) : null);

  async function send() {
    const h = parseHours(amount);
    if (!label.trim() || !h || busy) return;
    setBusy(true);
    setProblem(null);
    // One id per request as typed: a resend after a lost answer carries the same id and lands once, an edit gets a new one.
    const key = `${label.trim()}|${h}`;
    if (ask.current?.key !== key) ask.current = { key, id: crypto.randomUUID() };
    const id = ask.current.id;
    const res = await attempt(() => askForHours(label, h, id));
    setBusy(false);
    if (!res.ok) return setProblem(say(res.reason));
    ask.current = null;
    setAdded((r) => [{ id: res.id, label: label.trim(), date: local(res.createdAt, sc.tz).date, hours: h, state: "waiting", term, asked: true }, ...r]);
    setOpen(false);
    setLabel("");
    setAmount("");
    toast("Request sent");
  }

  async function report() {
    if (!wrong || !note.trim() || busy) return;
    setBusy(true);
    setProblem(null);
    const target = wrong;
    const res = await attempt(() => reportWrong(target.id, note));
    setBusy(false);
    if (!res.ok) return setProblem(say(res.reason));
    setReported((f) => new Set(f).add(target.id));
    setWrong(null);
    setNote("");
    toast("Sent to your adviser");
  }

  return (
    <>
      <Header title="Hours" install />
      <div className="px-5 min-[900px]:grid min-[900px]:grid-cols-[minmax(0,360px)_minmax(0,1fr)] min-[900px]:items-start min-[900px]:gap-x-24">
        <div>
        <div className="mt-8 text-ink-3">This term</div>
        <div className="display num mt-1 text-[56px] leading-[60px] tracking-[-0.02em]">
          <span className="sr-only">{fmtHoursMinutes(total)} of {goal} hours</span>
          <span aria-hidden>
            {(shownH > 0 || shownM === 0) && <>{shownH}<span className="ml-1 mr-2 text-[20px] font-medium text-ink-3">h</span></>}
            {shownM > 0 && <>{shownM}<span className="ml-1 text-[20px] font-medium text-ink-3">m</span></>}
          </span>
          <span aria-hidden className="ml-2 text-[20px] font-medium text-ink-3">/ {goal} h</span>
        </div>
        <div className="relative mt-5 h-1.5 overflow-hidden rounded-[3px] bg-line">
          <div className="fill h-full bg-accent" style={{ transform: `scaleX(${goal > 0 ? Math.min(1, total / goal) : 0})` }} />
          {waiting > 0 && total < goal && goal > 0 && (
            <div
              className="enter-fade absolute inset-y-0 bg-[repeating-linear-gradient(135deg,var(--accent)_0_2px,transparent_2px_5px)] opacity-60"
              style={{ left: `${Math.min(100, (total / goal) * 100)}%`, width: `${Math.min(100 - (total / goal) * 100, (waiting / goal) * 100)}%` }}
            />
          )}
        </div>
        {goalLines(total, goal, booked).map((l, i) => <div key={l} className={cn("num", i === 0 ? "mt-3 font-medium" : "mt-1 text-ink-2")}>{l}</div>)}
        {waiting > 0 && <div className="num mt-1 text-ink-3">{fmtHoursMinutes(waiting)} waiting</div>}
        {requests && (
          <button onClick={() => setOpen(true)} className="-ml-1 mt-1 flex min-h-11 items-center px-1 font-medium text-accent active:opacity-60 min-[900px]:hover:opacity-80">
            Request hours
          </button>
        )}
        {next && (
          <Link href={`/shifts?open=${next.id}`} className="mt-2 flex min-h-11 items-center py-2 text-ink-2 min-[900px]:hover:text-ink">
            {next.mine ? "Next shift" : "Next open"}: {next.title}, {next.when}
          </Link>
        )}

        <RemindToggle />
        </div>

        <div className="min-[900px]:pt-8">
        <h2 className="mt-4 mb-1 font-medium text-ink-3">{term}</h2>
        {current.length === 0 &&
          (next?.mine ? (
            <p className="flex min-h-12 items-center py-2 text-ink-2">Hours show up after your shift.</p>
          ) : (
            <div className="flex min-h-12 items-center justify-between gap-4 py-2">
              <span className="text-ink-2">No hours yet.</span>
              <Link href="/shifts" className="flex h-11 items-center rounded-control border border-line px-4 font-medium active:opacity-60 min-[900px]:hover:bg-panel">
                Find a shift
              </Link>
            </div>
          ))}
        {current.map((it) => (
          <Row key={it.id} it={it} onTap={tap(it)} onAgain={again(it)} />
        ))}
        {[...prior].map(([name, list]) => {
          const sum = list.filter((i) => i.state === "credited").reduce((n, i) => n + (i.hours ?? 0), 0);
          const on = shown.has(name);
          return (
            <div key={name}>
              <button
                aria-expanded={on}
                onClick={() => setShown((p) => { const n = new Set(p); if (on) n.delete(name); else n.add(name); return n; })}
                className="num flex min-h-12 w-full items-center text-left text-ink-2 active:opacity-60 min-[900px]:hover:text-ink max-[899px]:justify-between"
              >
                <span>{name} · {fmtHoursMinutes(sum)}</span>
                <ChevronDown size={20} strokeWidth={1.5} className={cn("text-ink-3 transition-transform min-[900px]:ml-2 min-[900px]:size-[15px]", on && "rotate-180")} />
              </button>
              {on && list.map((it) => <Row key={it.id} it={it} onTap={tap(it)} onAgain={again(it)} />)}
            </div>
          );
        })}
        </div>
      </div>

      <Panel open={open} onOpenChange={(o) => { setOpen(o); setProblem(null); }} title="Request hours" className={FLUSH_SHEET}>
        <h2 className="display text-[20px] leading-[26px]">Request hours</h2>
        <form
          className="flow-root"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <div className="mt-5 flex flex-col gap-3">
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="What you did"
              aria-label="What you did"
              maxLength={120}
              enterKeyHint="next"
              autoCapitalize="sentences"
              className={input}
            />
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              inputMode="decimal"
              placeholder="Hours, like 1.5"
              aria-label="Hours"
              enterKeyHint="send"
              autoComplete="off"
              className={`num ${input}`}
            />
            <p aria-live="polite" className={cn("num -mt-1 empty:hidden", parsed ? "text-ink-3" : "text-ink-2")}>{hoursHint(amount)}</p>
          </div>
          {problem && <p role="alert" className="mt-4 text-ink-2">{problem}</p>}
          <Button type="submit" size="sheet" variant="primary" pending={busy} className="mt-5 min-[900px]:float-right" disabled={!label.trim() || !parsed}>
            Send
          </Button>
        </form>
      </Panel>

      <Panel open={!!wrong} onOpenChange={(o) => { if (!o) { setWrong(null); setProblem(null); } }} title="This is wrong" className={FLUSH_SHEET}>
        <h2 className="display text-[20px] leading-[26px]">{wrong?.label}</h2>
        <div className="flow-root">
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="What is wrong" aria-label="What is wrong" className={`mt-5 w-full ${input}`} />
          {problem && <p role="alert" className="mt-4 text-ink-2">{problem}</p>}
          <Button size="sheet" variant="primary" pending={busy} className="mt-5 min-[900px]:float-right" onClick={report} disabled={!note.trim()}>
            Send
          </Button>
        </div>
      </Panel>
    </>
  );
}
