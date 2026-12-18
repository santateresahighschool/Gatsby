"use client";

import Link from "next/link";
import { useState } from "react";
import type { HoursItem, HoursState } from "@/db";
import { Button } from "@/ui/button";
import { Sheet } from "@/ui/drawer";
import { toast } from "@/ui/toast";
import { cn } from "@/lib/cn";
import { dayShort } from "@/lib/time";
import { RemindToggle } from "@/features/reminders/remind-toggle";
import { useFlag } from "@/features/settings/use-flags";
import { FLUSH_SHEET, fmtHours } from "./fmt";
import { Header } from "./header";

const STATE: Record<HoursState, { label: string; color: string }> = {
  waiting: { label: "Waiting", color: "text-warn" },
  credited: { label: "Credited", color: "text-ok" },
  absent: { label: "Absent", color: "text-bad" },
};

const input = "h-12 rounded-control border border-line px-3 text-[16px] outline-none placeholder:text-ink-3 focus:border-accent";

export type NextOpen = { id: string; title: string; when: string };

function Row({ it, flagged, onTap, disabled }: { it: HoursItem; flagged: boolean; onTap: () => void; disabled: boolean }) {
  return (
    <button onClick={onTap} disabled={disabled} className="flex min-h-16 w-full items-center justify-between gap-4 py-2 text-left">
      <div className="min-w-0">
        <div className="truncate">{it.label}</div>
        <div className="num text-ink-2">
          <span className={STATE[it.state].color}>{STATE[it.state].label}</span>
          <span className="text-ink-3">  {dayShort(it.date)}</span>
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end">
        <span className={cn("num font-medium", (it.hours === null || it.state === "waiting") && "text-ink-3")}>{it.hours === null ? "—" : fmtHours(it.hours)}</span>
        {flagged && <span className="text-ink-3">Sent</span>}
      </div>
    </button>
  );
}

export function HoursView({ total, goal, term, items: initial, next }: { total: number; goal: number; term: string; items: HoursItem[]; next: NextOpen | null }) {
  const requests = useFlag("hour_requests");
  const [items, setItems] = useState(initial);
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [wrong, setWrong] = useState<HoursItem | null>(null);
  const [note, setNote] = useState("");
  const [flagged, setFlagged] = useState<Set<string>>(new Set());
  const [shown, setShown] = useState<Set<string>>(new Set());

  const current = items.filter((i) => i.term === term);
  const prior = new Map<string, HoursItem[]>();
  items.filter((i) => i.term !== term).forEach((i) => prior.set(i.term, [...(prior.get(i.term) ?? []), i]));
  const tap = (it: HoursItem) => requests && !flagged.has(it.id) && setWrong(it);

  function send() {
    const h = Number(amount);
    if (!label.trim() || !(h > 0)) return;
    const req: HoursItem = { id: `rq-${Date.now()}`, label: label.trim(), date: "2026-12-18", hours: h, state: "waiting", term };
    setItems((r) => [req, ...r]);
    setOpen(false);
    setLabel("");
    setAmount("");
    toast("Request sent", () => setItems((r) => r.filter((x) => x.id !== req.id)));
  }

  function report() {
    if (!wrong || !note.trim()) return;
    const id = wrong.id;
    setFlagged((f) => new Set(f).add(id));
    setWrong(null);
    setNote("");
    toast("Sent to your teacher", () =>
      setFlagged((f) => {
        const n = new Set(f);
        n.delete(id);
        return n;
      }),
    );
  }

  return (
    <>
      <Header title="Hours" />
      <div className="px-5">
        <div className="display num mt-8 text-[56px] leading-[60px] tracking-[-0.02em]">
          {fmtHours(total)}
          <span className="ml-2 text-[20px] font-medium text-ink-3">/ {goal} h</span>
        </div>
        <div className="mt-5 h-1.5 overflow-hidden rounded-[3px] bg-line">
          <div className="fill h-full bg-accent" style={{ transform: `scaleX(${Math.min(1, total / goal)})` }} />
        </div>
        {total === 0 && next && (
          <Link href={`/shifts?open=${next.id}`} className="mt-2 flex min-h-11 items-center py-2 text-ink-2">
            Next open: {next.title}, {next.when}
          </Link>
        )}

        <RemindToggle />

        <h2 className="mt-4 mb-1 font-medium text-ink-3">{term}</h2>
        {current.length === 0 && (
          <Link href="/shifts" className="flex min-h-12 items-center text-ink-2">
            No hours yet. Sign up for a shift.
          </Link>
        )}
        {current.map((it) => (
          <Row key={it.id} it={it} flagged={flagged.has(it.id)} onTap={() => tap(it)} disabled={!requests} />
        ))}
        {[...prior].map(([name, list]) => {
          const sum = list.filter((i) => i.state === "credited").reduce((n, i) => n + (i.hours ?? 0), 0);
          const on = shown.has(name);
          return (
            <div key={name}>
              <button
                aria-expanded={on}
                onClick={() => setShown((p) => { const n = new Set(p); if (on) n.delete(name); else n.add(name); return n; })}
                className="num flex min-h-12 w-full items-center text-left text-ink-2"
              >
                {name} · {fmtHours(sum)} h
              </button>
              {on && list.map((it) => <Row key={it.id} it={it} flagged={flagged.has(it.id)} onTap={() => tap(it)} disabled={!requests} />)}
            </div>
          );
        })}
        {requests && (
          <button onClick={() => setOpen(true)} className="mt-4 mb-2 h-11 min-h-11 text-[16px] font-medium text-accent">
            Request hours
          </button>
        )}
      </div>

      <Sheet open={open} onOpenChange={setOpen} title="Request hours" className={FLUSH_SHEET}>
        <h2 className="display text-[20px] leading-[26px]">Request hours</h2>
        <div className="mt-5 flex flex-col gap-3">
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="What you did"
            className={input}
          />
          <input
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            inputMode="decimal"
            placeholder="Hours"
            className={`num ${input}`}
          />
        </div>
        <Button size="lg" variant="primary" className="mt-5" onClick={send} disabled={!label.trim() || !(Number(amount) > 0)}>
          Send
        </Button>
      </Sheet>

      <Sheet open={!!wrong} onOpenChange={(o) => !o && setWrong(null)} title="This is wrong" className={FLUSH_SHEET}>
        <h2 className="display text-[20px] leading-[26px]">{wrong?.label}</h2>
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="What is wrong" aria-label="What is wrong" className={`mt-5 w-full ${input}`} />
        <Button size="lg" variant="primary" className="mt-5" onClick={report} disabled={!note.trim()}>
          Send
        </Button>
      </Sheet>
    </>
  );
}
