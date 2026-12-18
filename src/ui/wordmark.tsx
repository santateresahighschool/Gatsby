import { cn } from "@/lib/cn";

// The Gatsby mark, traced from the owner's drawing. Left/right symmetric: one half, mirrored.
export const HALF = "M3915 18179 c-1027 -104 -1664 -914 -1816 -2309 -40 -372 -21 -1057 42 -1465 40 -265 118 -552 211 -775 238 -575 654 -938 1213 -1060 231 -50 281 -53 1105 -57 939 -6 1153 6 1410 77 180 50 364 181 439 313 67 117 113 323 126 557 42 814 266 1130 801 1130 915 0 1678 -933 1923 -2350 55 -318 68 -923 26 -1220 -131 -939 -527 -1598 -1032 -1716 -105 -25 -277 -15 -368 20 -394 152 -535 585 -302 928 29 42 104 134 167 203 247 273 299 374 307 600 12 303 -110 506 -382 640 -194 96 -105 90 -1395 86 -2302 -7 -2573 -14 -2802 -71 -801 -202 -1320 -935 -1468 -2075 -37 -290 -42 -399 -37 -812 6 -504 39 -813 127 -1196 259 -1121 872 -1775 1730 -1847 157 -13 5558 -13 5785 0 1140 66 1689 463 1754 1269 12 142 -1 445 -24 606 -80 535 -213 840 -620 1410 -295 414 -392 620 -431 923 -20 152 -14 310 15 424 131 508 617 862 1311 954 233 30 604 8 818 -50 l52 -14 0 679 c0 373 -4 679 -8 679 -5 0 -31 -7 -58 -15 -222 -65 -644 -83 -894 -37 -801 147 -1280 634 -1247 1267 19 352 125 590 482 1085 381 528 520 860 589 1408 19 144 21 503 6 632 -64 518 -364 864 -900 1040 -146 48 -307 82 -552 117 -193 27 -193 27 -3108 29 -1603 1 -2951 -2 -2995 -7z M12576 17228 c-43 -163 -48 -203 -53 -456 -6 -275 5 -413 52 -643 23 -114 23 -114 24 524 0 350 -1 637 -3 637 -1 0 -11 -28 -20 -62z M12572 7808 c-36 -201 -41 -244 -51 -444 -14 -268 13 -540 68 -674 7 -17 10 171 10 608 1 347 -1 632 -2 632 -2 0 -13 -55 -25 -122z";

export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="-1000 -627 2000 1254" fill="currentColor" aria-hidden className={cn("h-[1em] w-auto shrink-0", className)}>
      <path transform="matrix(0.1 0 0 -0.1 -1200 1200)" d={HALF} />
      <path transform="scale(-1 1) matrix(0.1 0 0 -0.1 -1200 1200)" d={HALF} />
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
