"use client";
// The Gatsby mark as a padlock, after Apple's privacy lock: the shackle lifts open and drops closed once when it comes into view and again on hover.
import { useEffect, useRef, useState } from "react";
import { HALF } from "@/ui/wordmark";
import s from "./lock-mark.module.css";

export function LockMark({ className }: { className?: string }) {
  const ref = useRef<SVGSVGElement>(null);
  const [play, setPlay] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        setPlay(true);
        io.disconnect();
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <svg ref={ref} viewBox="-1000 -1680 2000 2307" fill="currentColor" aria-hidden className={`${s.lock} ${className ?? ""}`} data-play={play || undefined} onPointerEnter={() => setPlay(true)} onAnimationEnd={() => setPlay(false)}>
      <path className={s.shackle} d="M -520 -480 V -780 A 520 520 0 0 1 520 -780 V -480" fill="none" stroke="currentColor" strokeWidth="190" />
      <path transform="matrix(0.1 0 0 -0.1 -1200 1200)" d={HALF} />
      <path transform="scale(-1 1) matrix(0.1 0 0 -0.1 -1200 1200)" d={HALF} />
    </svg>
  );
}
