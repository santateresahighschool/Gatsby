"use client";
// The Gatsby mark as a padlock with a hinged shackle seated in the flat top of its upper piece: the left leg is the pivot and stays seated, the right leg lifts out, and the shackle swings shut and clicks once when it comes into view (and again on hover).
import { useEffect, useRef, useState } from "react";
import { MARK_BOTTOM, MARK_TOP } from "@/ui/wordmark";
import s from "./lock-mark.module.css";

type Phase = "closed" | "armed" | "shut" | "cycle";

export function LockMark({ className }: { className?: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const [phase, setPhase] = useState<Phase>("closed");

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let first = true;
    const io = new IntersectionObserver(
      ([e]) => {
        const seen = e.intersectionRatio >= 0.5;
        // Out of view after hydration: wait open, so the lock the visitor sees is the one that swings shut. Already in view: open and shut as one move.
        if (first && !seen) setPhase("armed");
        else if (seen) setPhase((p) => (first ? "cycle" : p === "armed" ? "shut" : p));
        first = false;
        if (seen) io.disconnect();
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const replay = () => setPhase((p) => (p === "closed" ? "cycle" : p));

  return (
    <svg ref={ref} viewBox="0 -36 100 136" fill="currentColor" aria-hidden className={`${s.lock} ${className ?? ""}`} data-phase={phase} onPointerEnter={replay} onAnimationEnd={() => setPhase("closed")}>
      <path className={s.shackle} d="M 41 12 V -8 A 19 19 0 0 1 79 -8 V 12" fill="none" stroke="currentColor" strokeWidth="9" />
      <path d={MARK_TOP} />
      <path d={MARK_BOTTOM} />
    </svg>
  );
}
