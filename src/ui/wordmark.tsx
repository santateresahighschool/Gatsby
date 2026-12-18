"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { cn } from "@/lib/cn";

const LETTERS = ["G", "A", "T", "S", "B", "Y"];
// Each letter lands a few pixels off its baseline while the thread passes, then settles.
const OFFSETS = [-5, 4, -3, 5, -4, 3];

// The thread draws only on the first visit in a browser session and never plays under reduced motion.
// Any key press or tap skips to the end state.
function useIntro(enabled: boolean) {
  const [playing, setPlaying] = useState(false);
  useLayoutEffect(() => {
    if (!enabled) return;
    let seen = false;
    try {
      seen = sessionStorage.getItem("gatsby:intro") === "1";
      sessionStorage.setItem("gatsby:intro", "1");
    } catch {}
    if (seen || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    queueMicrotask(() => setPlaying(true));
  }, [enabled]);
  useEffect(() => {
    if (!playing) return;
    const stop = () => setPlaying(false);
    const timer = setTimeout(stop, 1450);
    window.addEventListener("keydown", stop, { once: true });
    window.addEventListener("pointerdown", stop, { once: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", stop);
      window.removeEventListener("pointerdown", stop);
    };
  }, [playing]);
  return playing;
}

export function Wordmark({ className, animate = false }: { className?: string; animate?: boolean }) {
  const playing = useIntro(animate);
  return (
    <span role="img" aria-label="Gatsby" className={cn("wordmark relative inline-block whitespace-nowrap", className)}>
      {animate ? (
        <>
          <span aria-hidden className={cn(playing && "thread-play")}>
            {LETTERS.map((letter, i) => (
              <span key={i} className="thread-letter inline-block" style={{ "--dy": `${OFFSETS[i]}px`, "--i": i } as React.CSSProperties}>
                {letter}
              </span>
            ))}
          </span>
          {playing && (
            <svg aria-hidden viewBox="0 0 100 40" preserveAspectRatio="none" className="thread-svg pointer-events-none absolute inset-x-0 -top-[0.45em] h-[1.9em] w-full overflow-visible" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path className="thread-arc" pathLength="1" vectorEffect="non-scaling-stroke" d="M2 26 C2 14 8 10 15 10" />
              <path className="thread-loop" pathLength="1" vectorEffect="non-scaling-stroke" d="M15 10 C30 -2 34 30 48 18 S66 0 76 16 S92 30 98 20" />
              <path className="thread-taut" vectorEffect="non-scaling-stroke" d="M2 32 L98 32" strokeWidth="1" />
            </svg>
          )}
        </>
      ) : (
        <span aria-hidden>Gatsby</span>
      )}
    </span>
  );
}

// The first arc of the thread, looping, shown in place of a spinner while a code sends or checks.
export function ThreadArc({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width="22" height="22" className={cn("thread-spin", className)} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path pathLength="1" d="M4 14 C4 7 8 4 13 4 C18 4 20 8 20 11" />
    </svg>
  );
}
