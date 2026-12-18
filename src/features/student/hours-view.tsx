"use client";

import { useState } from "react";
import type { HoursItem, HoursState } from "@/db";
import { Button } from "@/ui/button";
import { Sheet } from "@/ui/drawer";
import { toast } from "@/ui/toast";
import { cn } from "@/lib/cn";
import { dayShort, hours } from "@/lib/time";
import { RemindToggle } from "@/features/reminders/remind-toggle";
import { useFlag } from "@/features/settings/use-flags";
import { Header } from "./header";

const STATE: Record<HoursState, { label: string; color: string }> = {
  waiting: { label: "Waiting", color: "text-warn" },
  credited: { label: "Credited", color: "text-ok" },
  absent: { label: "Absent", color: "text-bad" },
};

const input = "h-12 rounded-control border border-line px-3 text-[16px] outline-none placeholder:text-ink-3 focus:border-accent";

export function HoursView({ total, goal, term, items: initial }: { total: number; goal: number; term: string; items: HoursItem[] }) {
  const requests = useFlag("hour_requests");
  const [items, setItems] = useState(initial);
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [amount, setAmount] = useState("");
  const [wrong, setWrong] = useState<HoursItem | null>(null);
  const [note, setNote] = useState("");
  const [flagged, setFlagged] = useState<Set<string>>(new Set());

  function send() {
    const h = Number(amount);
    if (!label.trim() || !(h > 0)) return;
    const req: HoursItem = { id: `rq-${Date.now()}`, label: label.trim(), date: "2026-12-18", hours: h, state: "waiting" };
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
        <div className="display num mt-8 text-[64px] leading-none">
          {hours(total)}
          <span className="ml-2 text-[20px] font-medium text-ink-3">/ {goal} h</span>
        </div>
        <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${Math.min(100, (total / goal) * 100)}%` }} />
        </div>
        <p className="num mt-2 text-[14px] text-ink-2">{hours(Math.max(0, goal - total))} h to go</p>

        <RemindToggle />

        <h2 className="mt-4 mb-1 text-[13px] font-medium text-ink-3">{term}</h2>
        {items.map((it) => (
          <button
            key={it.id}
            onClick={() => requests && !flagged.has(it.id) && setWrong(it)}
            disabled={!requests}
            className="flex min-h-16 w-full items-center justify-between gap-4 py-2 text-left"
          >
            <div className="min-w-0">
              <div className="truncate">{it.label}</div>
              <div className="num text-[14px] text-ink-2">
                <span className={STATE[it.state].color}>{STATE[it.state].label}</span>
                <span className="text-ink-3">  {dayShort(it.date)}</span>
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-end">
              <span className={cn("num font-medium", it.hours === null && "text-ink-3")}>{it.hours === null ? "—" : hours(it.hours)}</span>
              {flagged.has(it.id) && <span className="text-[13px] text-ink-3">Sent</span>}
            </div>
          </button>
        ))}
        {requests && (
          <button onClick={() => setOpen(true)} className="mt-4 mb-2 h-11 text-[15px] font-medium text-accent">
            Request hours
          </button>
        )}
      </div>

      <Sheet open={open} onOpenChange={setOpen} title="Request hours">
        <h2 className="display text-[24px] leading-8">Request hours</h2>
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

      <Sheet open={!!wrong} onOpenChange={(o) => !o && setWrong(null)} title="This is wrong">
        <h2 className="display text-[24px] leading-8">{wrong?.label}</h2>
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="What is wrong" aria-label="What is wrong" className={`mt-5 w-full ${input}`} />
        <Button size="lg" variant="primary" className="mt-5" onClick={report} disabled={!note.trim()}>
          Send
        </Button>
      </Sheet>
    </>
  );
}
