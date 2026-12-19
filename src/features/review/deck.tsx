"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Undo2 } from "lucide-react";
import type { SignupRow } from "@/db/types";
import { Button } from "@/ui/button";
import { Kbd } from "@/ui/kbd";
import { cn } from "@/lib/cn";
import { Card, Face, type CardHandle } from "./review-card";
import type { Decision } from "./stage";

// The empty state arrives where the cards were. After a confirm the check settles first, then the words rise under it, the
// counts a beat later and the button last, each 40ms behind the one before (ADR 0065).
// A school that has never had a shift says what lands here instead, with the one button that starts it.
export function Caught({ done, fresh, onNew }: { done?: { present: number; absent: number }; fresh?: boolean; onNew?: () => void }) {
  const router = useRouter();
  if (fresh && onNew)
    return (
      <div className="m-auto flex flex-col items-center gap-2 px-6 text-center text-[13px] text-ink-3 max-[899px]:text-[15px]">
        <p className="display arrive text-[20px] leading-7 text-ink">Nothing to review yet</p>
        <p className="arrive">Check-ins that need a decision land here.</p>
        <Button variant="outline" onClick={onNew} className="arrive arrive-late mt-4 max-[899px]:h-11 max-[899px]:px-4">
          New shift
          <Kbd className="max-[899px]:hidden">C</Kbd>
        </Button>
      </div>
    );
  return (
    <div className="m-auto flex flex-col items-center gap-2 text-[13px] text-ink-3 max-[899px]:text-[15px]">
      {done && (
        <span className="settle mb-2 grid size-14 place-items-center rounded-full bg-ok/10 text-ok">
          <Check size={28} strokeWidth={1.5} />
        </span>
      )}
      <p className={cn("display text-[20px] leading-7 text-ink", done ? "settle settle-2" : "arrive")}>All caught up</p>
      {done && (
        <p className="num settle settle-3">
          {done.present} present, {done.absent} absent
        </p>
      )}
      <Button variant="outline" onClick={() => router.push("/teacher")} className={cn("mt-4 max-[899px]:h-11 max-[899px]:px-4", done ? "settle settle-4" : "arrive arrive-late")}>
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
  was,
  onBack,
  onMore,
  onDecide,
}: {
  front?: SignupRow;
  peek?: SignupRow;
  ghost?: SignupRow;
  position: number;
  total: number;
  enter?: { id: string; dir: 1 | -1 };
  handle: React.RefObject<CardHandle | null>;
  was?: number;
  onBack?: () => void;
  onMore?: () => void;
  onDecide: (to: Decision) => void;
}) {
  const [lifted, setLifted] = useState<string>();
  const send = (to: Decision) => {
    handle.current?.fling(to === "present" ? 1 : -1);
  };
  const shown = front ?? ghost;
  if (!shown) return null;
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center gap-3 overflow-hidden px-5 pt-1 pb-24 min-[900px]:justify-center min-[900px]:gap-6 min-[900px]:px-4 min-[900px]:pb-4">
      <div className="relative w-full max-w-[420px] min-h-0 flex-1 min-[900px]:flex-none">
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
            className="h-full"
            from={enter?.id === front.id ? enter.dir : undefined}
            was={was}
            onMore={onMore}
            onLeave={() => setLifted(front.id)}
            onDecide={onDecide}
          />
        ) : (
          <Face row={shown} className="h-full" aria-hidden />
        )}
      </div>
      <div className="flex w-full max-w-[420px] items-center justify-between min-[900px]:grid min-[900px]:grid-cols-[1fr_auto_1fr]">
        <Button
          variant="quiet"
          onClick={onBack}
          disabled={!onBack}
          aria-label="Undo the last mark"
          className={cn("-ml-2 justify-self-start h-9 gap-1 px-2 text-ink-3 max-[899px]:h-11 max-[899px]:px-3 max-[899px]:text-[15px]", !onBack && "invisible")}
        >
          <Undo2 size={15} strokeWidth={1.5} className="max-[899px]:size-5" />
          Undo <Kbd className="max-[899px]:hidden">S</Kbd>
        </Button>
        <div className="flex items-center gap-2 max-[899px]:hidden">
          <Button variant="quiet" size="md" disabled={!front} onClick={onMore}>
            More <Kbd>W</Kbd>
          </Button>
          <Button variant="outline" size="md" disabled={!front} onClick={() => send("absent")}>
            Absent <Kbd>A</Kbd>
          </Button>
          <Button variant="primary" size="md" disabled={!front} onClick={() => send("present")}>
            Present <Kbd className="border-white/30 bg-transparent text-white/80">D</Kbd>
          </Button>
        </div>
        <Button variant="quiet" disabled={!front} onClick={onMore} className="h-11 px-3 text-[15px] text-ink-2 min-[900px]:hidden">
          Set hours
        </Button>
        <span className="num text-[13px] text-ink-3 justify-self-end max-[899px]:text-[15px]">
          {position} of {total}
        </span>
      </div>
      <div className="hidden max-[899px]:contents">
        <Button variant="outline" className="sr-only" disabled={!front} onClick={() => send("absent")}>Absent</Button>
        <Button variant="primary" className="sr-only" disabled={!front} onClick={() => send("present")}>Present</Button>
      </div>
    </div>
  );
}
