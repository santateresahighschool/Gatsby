"use client";

import { useEffect, useImperativeHandle, useLayoutEffect, useRef } from "react";
import { Check, X } from "lucide-react";
import type { SignupRow } from "@/db/types";
import { cn } from "@/lib/cn";
import { buzz } from "@/lib/device";
import { clock, dayShort, hours } from "@/lib/time";

import { creditOf, FLAG, missing, type Decision } from "./stage";

const COMMIT = 110;
export const credit = creditOf;

// Why a row needs a look, as a small chip beside the name; the time range keeps its own line.
export function FlagChip({ flag }: { flag?: SignupRow["flag"] }) {
  return flag ? <span className="shrink-0 rounded-full bg-warn/12 px-2 py-0.5 text-[12px] font-medium text-warn max-[899px]:text-[13px]">{FLAG[flag]}</span> : null;
}
const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export type CardHandle = { fling: (dir: 1 | -1) => void; busy: () => boolean };

// Drag the card: right is present, left is absent. A wash and a mark fade in with the drag, a buzz says it is armed, and letting go
// past the line (or a quick flick) sends it. The tilt is capped and the resting card sits inside the gutter; a cancelled touch always springs back.
// fling(dir) is the same exit for the buttons and keys, and `from` flies a card back in from the side it left (the Back control).
// Reduced motion drops the travel and tilt and leaves a short cross-fade.
export function Card({
  row,
  ref,
  from,
  className,
  was,
  onLeave,
  onMore,
  onDecide,
}: {
  className?: string;
  row: SignupRow;
  ref?: React.Ref<CardHandle>;
  from?: 1 | -1;
  was?: number;
  onMore?: () => void;
  onLeave?: () => void;
  onDecide: (to: Decision) => void;
}) {
  const card = useRef<HTMLDivElement>(null);
  const yes = useRef<HTMLDivElement>(null);
  const no = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; dx: number; dy: number; t: number; v: number; armed: boolean; axis?: "x" | "y" } | null>(null);
  const busy = useRef(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  useLayoutEffect(() => {
    const c = card.current;
    if (!c || !from) return;
    c.style.transition = "none";
    c.style.opacity = "0";
    if (!calm()) c.style.transform = `translateX(${from * (window.innerWidth + 80)}px) rotate(${from * 6}deg)`;
    void c.offsetWidth;
    c.style.transition = calm() ? "opacity var(--dur-1) var(--ease)" : "transform var(--dur-3) var(--ease), opacity var(--dur-3) var(--ease)";
    c.style.transform = "";
    c.style.opacity = "";
  }, [from]);

  const send = (dir: 1 | -1) => {
    const c = card.current;
    if (!c || busy.current) return;
    busy.current = true;
    onLeave?.();
    const still = calm();
    c.style.transition = still ? "opacity var(--dur-1) var(--ease)" : "transform var(--dur-3) var(--ease), opacity var(--dur-3) var(--ease)";
    if (!still) c.style.transform = `translateX(${dir * (window.innerWidth + 80)}px) rotate(${dir * 6}deg)`;
    c.style.opacity = "0";
    if (yes.current) yes.current.style.opacity = dir > 0 ? "1" : "0";
    if (no.current) no.current.style.opacity = dir < 0 ? "1" : "0";
    timer.current = window.setTimeout(() => onDecide(dir > 0 ? "present" : "absent"), still ? 120 : 200);
  };
  useImperativeHandle(ref, () => ({ fling: send, busy: () => busy.current }));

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
    drag.current = { x: e.clientX, y: e.clientY, dx: 0, dy: 0, t: e.timeStamp, v: 0, armed: false };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    d.dy = dy;
    if (!d.axis && Math.hypot(dx, dy) > 12) d.axis = Math.abs(dy) > Math.abs(dx) * 1.2 ? "y" : "x";
    // An upward pull is the More sheet: the card rises a little, damped, and never decides anything.
    if (d.axis === "y") {
      if (card.current) card.current.style.transform = `translateY(${Math.min(0, dy) * 0.5}px)`;
      return;
    }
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
    if (d.axis === "y") {
      c.style.transition = "transform var(--dur-2) var(--ease)";
      c.style.transform = "";
      if (e.type !== "pointercancel" && d.dy < -70) onMore?.();
      return;
    }
    const v = e.timeStamp - d.t > 80 ? 0 : d.v;
    const flick = Math.abs(d.dx) > 40 && Math.abs(v) > 0.6 && Math.sign(v) === Math.sign(d.dx);
    if (e.type !== "pointercancel" && (Math.abs(d.dx) > COMMIT || flick)) {
      if (!d.armed) buzz();
      send(d.dx > 0 ? 1 : -1);
    } else {
      c.style.transition = "transform var(--dur-2) var(--ease)";
      paint(0);
    }
  };

  return (
    <Face
      ref={card}
      row={row}
      was={was}
      data-no-swipe
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      className={cn("cursor-grab touch-none active:cursor-grabbing", className)}
    >
      <Verdict ref={yes} tone="ok" icon={<Check size={28} strokeWidth={2} />} label="Present" />
      <Verdict ref={no} tone="bad" icon={<X size={28} strokeWidth={2} />} label="Absent" />
    </Face>
  );
}

// The card itself, with no gestures: the live card wraps it, and the one waiting underneath is a plain Face.
export function Face({
  row,
  ref,
  className,
  children,
  was,
  ...rest
}: { row: SignupRow; was?: number; ref?: React.Ref<HTMLDivElement> } & React.HTMLAttributes<HTMLDivElement>) {
  const lost = missing(row);
  return (
    <div
      ref={ref}
      {...rest}
      className={cn("relative flex flex-col gap-1 rounded-sheet bg-bg p-6 shadow-[0_8px_32px_oklch(0_0_0/0.08)] select-none", className)}
    >
      {children}
      <div className="relative flex min-w-0 items-start justify-between gap-4">
        <div className="flex min-w-0 items-baseline gap-2">
          <h2 className="display truncate text-[22px] leading-7 max-[899px]:text-[28px] max-[899px]:leading-9">{row.student.name}</h2>
          {row.student.grade && <span className="shrink-0 text-[13px] text-ink-3 max-[899px]:text-[15px]">{row.student.grade}th</span>}
          <FlagChip flag={row.flag} />
        </div>
        <p className="num shrink-0 text-right text-[28px] leading-8 font-semibold">
          {hours(credit(row))}
          <span className="ml-0.5 text-[17px] font-normal text-ink-3">h</span>
          {was !== undefined && <span className="block text-[13px] leading-4 font-normal text-ink-3 max-[899px]:text-[15px]">was {hours(was)}h</span>}
        </p>
      </div>
      <p className="relative truncate text-[13px] text-ink-2 max-[899px]:text-[15px]">
        {row.shift.title} <span className="text-ink-3">{dayShort(row.shift.date)}</span>
      </p>
      <p className={cn("num relative truncate text-[13px] max-[899px]:text-[15px]", lost ? "text-warn" : "text-ink-3")}>
        {clock(row.checkedIn ?? row.shift.start, true)} – {!row.checkedOut ? "no check-out" : clock(row.checkedOut, true)}
      </p>
    </div>
  );
}

function Verdict({ ref, tone, icon, label }: { ref: React.Ref<HTMLDivElement>; tone: "ok" | "bad"; icon: React.ReactNode; label: string }) {
  return (
    <div
      ref={ref}
      aria-hidden
      className={cn(
        "pointer-events-none absolute inset-0 flex items-end justify-end rounded-sheet p-5 opacity-0",
        tone === "ok" ? "text-ok" : "text-bad",
      )}
      style={{ background: `color-mix(in oklch, var(--${tone}) 12%, transparent)` }}
    >
      <span role="img" aria-label={label}>{icon}</span>
    </div>
  );
}
