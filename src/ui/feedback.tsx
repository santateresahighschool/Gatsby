"use client";

import { useEffect, useRef, useState } from "react";
import { gate } from "@/lib/gate";
import { cn } from "@/lib/cn";
import { Button } from "./button";
import { Kbd } from "./kbd";
import { ThreadArc } from "./wordmark";

// True only after `busy` has held 200ms, then stays at least 400ms (DESIGN.md Motion).
export function useDelayed(busy: boolean, wait = 200, min = 400) {
  const [shown, setShown] = useState(false);
  const g = useRef<ReturnType<typeof gate> | null>(null);
  useEffect(() => {
    const it = gate(setShown, wait, min);
    g.current = it;
    return () => it.stop();
  }, [wait, min]);
  useEffect(() => {
    g.current?.set(busy);
  }, [busy]);
  return shown;
}

// The thread arc (ADR 0027) is the one spinner; reduced motion freezes it.
export function Spinner({ className }: { className?: string }) {
  return <ThreadArc className={cn("size-3.5 shrink-0", className)} />;
}

// A spinner that waits its turn: nothing for fast work, then at least 400ms once it shows.
export function Pending({ busy, label, className }: { busy: boolean; label?: string; className?: string }) {
  const shown = useDelayed(busy);
  if (!shown) return null;
  return (
    <span role="status" className={cn("enter-fade inline-flex items-center gap-1.5 text-ink-3", className)}>
      <Spinner />
      {label}
    </span>
  );
}

// What went wrong and the one way out, in place of the content that failed.
export function InlineError({ reason, onRetry, className }: { reason: string; onRetry?: () => void; className?: string }) {
  return (
    <div role="alert" className={cn("flex items-center gap-3 text-[13px] text-ink-2 max-[899px]:text-[15px]", className)}>
      <span>{reason}</span>
      {onRetry && (
        <Button variant="outline" onClick={onRetry} className="max-[899px]:h-11 max-[899px]:px-4">
          Retry
        </Button>
      )}
    </div>
  );
}

// One line, plus the action and its key: "No shifts yet. Press C."
// `also` is a second button beside the first.
export function Empty({ children, action, k, onAction, also, className }: { children: React.ReactNode; action?: string; k?: string; onAction?: () => void; also?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("m-auto flex flex-col items-center gap-3 py-10 text-center text-[13px] text-ink-3 max-[899px]:text-[15px]", className)}>
      <p>{children}</p>
      {((action && onAction) || also) && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          {action && onAction && (
            <Button variant="outline" onClick={onAction} className="max-[899px]:h-11 max-[899px]:px-4">
              {action}
              {k && <Kbd className="max-[899px]:hidden">{k}</Kbd>}
            </Button>
          )}
          {also}
        </div>
      )}
    </div>
  );
}
