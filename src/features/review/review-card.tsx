"use client";

import { useEffect, useRef } from "react";
import { Check, X } from "lucide-react";
import type { SignupRow } from "@/db/types";
import { cn } from "@/lib/cn";
import { buzz } from "@/lib/device";
import { clock, dayShort, duration, hours } from "@/lib/time";

export type Decision = "present" | "absent";

const COMMIT = 110;
export const credit = (r: SignupRow) => r.credit ?? duration(r.shift.start, r.shift.end);
export const missing = (r: SignupRow) => r.attendance === "missing_checkout";
export const FLAG = { auto_closed: "Auto-closed", poster: "Poster code" } as const;

// Drag the card: right is present, left is absent. A wash and a mark fade in with the drag, a buzz says it is armed, and letting go
// past the line (or a quick flick) sends it. The tilt is capped and the resting card sits inside the gutter; a cancelled touch always springs back.
export function Card({ row, onDecide }: { row: SignupRow; onDecide: (to: Decision) => void }) {
  const card = useRef<HTMLDivElement>(null);
  const yes = useRef<HTMLDivElement>(null);
  const no = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; dx: number; t: number; v: number; armed: boolean } | null>(null);
  const busy = useRef(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const lost = missing(row);

  const paint = (dx: number) => {
    const c = card.current;
    if (!c) return;
    const tilt = Math.max(-6, Math.min(6, dx / 40));
    c.style.transform = dx ? `translateX(${dx}px) rotate(${tilt}deg)` : "";
    const a = Math.min(1, Math.abs(dx) / COMMIT);
    if (yes.current) yes.current.style.opacity = String(dx > 0 ? a : 0);
    if (no.current) no.current.style.opacity = String(dx < 0 ? a : 0);
  };

  const onDown = (e: React.PointerEvent) => {
    if (busy.current || drag.current || e.button) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    if (card.current) card.current.style.transition = "none";
    drag.current = { x: e.clientX, dx: 0, t: e.timeStamp, v: 0, armed: false };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dt = e.timeStamp - d.t;
    if (dt > 0) d.v = (dx - d.dx) / dt;
    d.dx = dx;
    d.t = e.timeStamp;
    const armed = Math.abs(dx) > COMMIT;
    if (armed !== d.armed) {
      d.armed = armed;
      if (armed) buzz();
    }
    paint(dx);
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    const c = card.current;
    if (!d || !c) return;
    const v = e.timeStamp - d.t > 80 ? 0 : d.v;
    const flick = Math.abs(d.dx) > 40 && Math.abs(v) > 0.6 && Math.sign(v) === Math.sign(d.dx);
    if (e.type !== "pointercancel" && (Math.abs(d.dx) > COMMIT || flick)) {
      busy.current = true;
      const dir = d.dx > 0 ? 1 : -1;
      if (!d.armed) buzz();
      c.style.transition = "transform var(--dur-3) var(--ease), opacity var(--dur-3) var(--ease)";
      c.style.transform = `translateX(${dir * (window.innerWidth + 80)}px) rotate(${dir * 6}deg)`;
      c.style.opacity = "0";
      timer.current = window.setTimeout(() => onDecide(dir > 0 ? "present" : "absent"), 200);
    } else {
      c.style.transition = "transform var(--dur-2) var(--ease)";
      paint(0);
    }
  };

  return (
    <div
      ref={card}
      data-no-swipe
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      className="relative flex cursor-grab touch-pan-y flex-col gap-6 rounded-sheet bg-bg p-6 shadow-[0_8px_32px_oklch(0_0_0/0.08)] select-none active:cursor-grabbing"
    >
      <Verdict ref={yes} tone="ok" icon={<Check size={28} strokeWidth={2} />} label="Present" />
      <Verdict ref={no} tone="bad" icon={<X size={28} strokeWidth={2} />} label="Absent" />
      <div className="relative flex min-w-0 flex-col gap-1 pr-12">
        <div className="flex min-w-0 items-baseline gap-2">
          <h2 className="display truncate text-[22px] leading-7 max-[899px]:text-[28px] max-[899px]:leading-9">{row.student.name}</h2>
          <span className="shrink-0 text-[13px] text-ink-3 max-[899px]:text-[15px]">{row.student.grade}th</span>
        </div>
        <p className="truncate text-[13px] text-ink-2 max-[899px]:text-[15px]">
          {row.shift.title} <span className="text-ink-3">{dayShort(row.shift.date)}</span>
        </p>
      </div>
      <div className="relative flex min-w-0 items-end justify-between gap-4">
        <p className={cn("num min-w-0 truncate text-[13px] max-[899px]:text-[15px]", row.flag ? "text-warn" : "text-ink-2")}>
          {clock(row.checkedIn ?? row.shift.start, true)} – {row.flag ? FLAG[row.flag] : lost || !row.checkedOut ? "no check-out" : clock(row.checkedOut, true)}
        </p>
        <p className="num shrink-0 text-[28px] leading-8 font-semibold">
          {lost ? "—" : hours(credit(row))}
          {!lost && <span className="ml-0.5 text-[17px] font-normal text-ink-3">h</span>}
        </p>
      </div>
    </div>
  );
}

function Verdict({ ref, tone, icon, label }: { ref: React.Ref<HTMLDivElement>; tone: "ok" | "bad"; icon: React.ReactNode; label: string }) {
  return (
    <div
      ref={ref}
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-0 flex justify-end rounded-sheet p-5 opacity-0",
        tone === "ok" ? "text-ok" : "text-bad",
      )}
      style={{ background: `color-mix(in oklch, var(--${tone}) 12%, transparent)` }}
    >
      <span role="img" aria-label={label}>{icon}</span>
    </div>
  );
}
