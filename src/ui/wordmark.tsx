import { cn } from "@/lib/cn";

// The Gatsby mark: a two-piece S, drawn by hand in cubic curves on a 100 by 100 box from the owner's drawing. The upper piece has a
// flat top that slants down to the left, the lower piece a flat bottom, and a wavy gap runs between them.
export const MARK_TOP = "M39.6 1.5H80.8C91.1 1.5 99.4 10 99.4 20.3C99.4 30.7 91.1 39.2 80.8 39.2C75 39.2 69.5 37 62.1 37C52.9 37 45.7 42.9 39.7 50.5C32.5 59.1 26.6 62.8 18.9 62.8C8.3 62.8 0 54.3 0 43.8C0 37.7 2.2 33.5 5.4 29.2L16.5 14C22.4 5.9 30.3 1.5 39.6 1.5Z";
export const MARK_BOTTOM = "M17.7 66.2C24.8 66.2 30.3 71 39.6 71.2C49.2 71.3 56.7 67.3 63 56.7C67.7 48.8 73.2 43.6 80.8 43.6C92.2 43.6 100 54.7 100 67.3C100 84.8 86.7 98.5 71.9 98.5H17.7C8.7 98.5 1.1 91.3 1.1 82.4C1.1 73.4 8.7 66.2 17.7 66.2Z";

export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" fill="currentColor" aria-hidden className={cn("h-[1em] w-auto shrink-0", className)}>
      <path d={MARK_TOP} />
      <path d={MARK_BOTTOM} />
    </svg>
  );
}

// "Gatsby" in Inter semibold with Linear-tight tracking. Inter's capitals sit centered in a 1em line box, so centering the mark on the box centers it on the cap height; the mark is a touch taller than the capitals so the solid shape does not read smaller than the letters.
export function Wordmark({ className }: { className?: string }) {
  return (
    <span role="img" aria-label="Gatsby" data-lockup className={cn("inline-flex items-center gap-[0.32em] leading-none font-semibold [font-feature-settings:normal] tracking-[-0.025em] text-ink", className)}>
      <Mark className="h-[0.8em] -translate-y-[0.02em]" />
      <span aria-hidden data-word className="[text-box:trim-both_cap_alphabetic]">Gatsby</span>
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
