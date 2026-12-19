"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { SignupRow } from "@/db/types";
import { Button } from "@/ui/button";
import { Kbd } from "@/ui/kbd";
import { Card, Face, type CardHandle } from "./review-card";
import type { Decision } from "./stage";

// The empty state arrives where the cards were: text first, the button a beat behind.
export function Caught() {
  const router = useRouter();
  return (
    <div className="m-auto flex flex-col items-center gap-3 text-[13px] text-ink-3 max-[899px]:text-[15px]">
      <p className="arrive">All caught up.</p>
      <Button variant="outline" onClick={() => router.push("/teacher")} className="arrive arrive-late max-[899px]:h-11 max-[899px]:px-4">
        Today
      </Button>
    </div>
  );
}

// One card at a time. The one waiting underneath is the real next card, a notch smaller, and it rises to take the front as
// the top card leaves, so there is always something under the finger. `ghost` is the last card held still behind the confirm sheet.
export function Deck({
  front,
  peek,
  ghost,
  position,
  total,
  enter,
  handle,
  onBack,
  onDecide,
}: {
  front?: SignupRow;
  peek?: SignupRow;
  ghost?: SignupRow;
  position: number;
  total: number;
  enter?: { id: string; dir: 1 | -1 };
  handle: React.RefObject<CardHandle | null>;
  onBack?: () => void;
  onDecide: (to: Decision) => void;
}) {
  const [lifted, setLifted] = useState<string>();
  const send = (to: Decision) => {
    handle.current?.fling(to === "present" ? 1 : -1);
  };
  const shown = front ?? ghost;
  if (!shown) return null;
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 overflow-hidden px-4 max-[899px]:gap-6 max-[899px]:px-5 max-[899px]:pb-12">
      <div className="grid w-full max-w-[420px] grid-cols-[1fr_auto_1fr] items-center">
        <div>
          {onBack && (
            <Button variant="quiet" onClick={onBack} className="-ml-2 h-9 px-2 max-[899px]:h-11 max-[899px]:px-3 max-[899px]:text-[15px]">
              Back <Kbd className="max-[899px]:hidden">W</Kbd>
            </Button>
          )}
        </div>
        <span className="num text-[13px] text-ink-3 max-[899px]:text-[15px]">
          {position} of {total}
        </span>
        <div />
      </div>
      <div className="relative w-full max-w-[420px]">
        {front && peek && (
          <div
            key={peek.id}
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              transform: lifted === front.id ? "none" : "translateY(10px) scale(0.96)",
              transition: "transform var(--dur-3) var(--ease)",
            }}
          >
            <Face row={peek} className="h-full" />
          </div>
        )}
        {front ? (
          <Card
            key={front.id}
            ref={handle}
            row={front}
            from={enter?.id === front.id ? enter.dir : undefined}
            onLeave={() => setLifted(front.id)}
            onDecide={onDecide}
          />
        ) : (
          <Face row={shown} aria-hidden />
        )}
      </div>
      <div aria-hidden className="flex w-full max-w-[420px] justify-between px-1 text-[15px] text-ink-3 min-[900px]:hidden">
        <span className="flex items-center gap-1.5">
          <ArrowLeft size={20} strokeWidth={1.5} /> Absent
        </span>
        <span className="flex items-center gap-1.5">
          Present <ArrowRight size={20} strokeWidth={1.5} />
        </span>
      </div>
      <div className="hidden max-[899px]:contents">
        <Button variant="outline" className="sr-only" disabled={!front} onClick={() => send("absent")}>Absent</Button>
        <Button variant="primary" className="sr-only" disabled={!front} onClick={() => send("present")}>Present</Button>
      </div>
      <div className="flex items-center gap-2 max-[899px]:hidden">
        <Button variant="outline" size="md" disabled={!front} onClick={() => send("absent")}>
          Absent <Kbd>A</Kbd>
        </Button>
        <Button variant="primary" size="md" disabled={!front} onClick={() => send("present")}>
          Present <Kbd className="border-white/30 bg-transparent text-white/80">D</Kbd>
        </Button>
      </div>
    </div>
  );
}
