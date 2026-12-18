import { useId } from "react";
import { cn } from "@/lib/cn";
import { HALF } from "./wordmark";

// The mark builds itself while something loads: each quarter grows out from the center and fades in,
// clockwise from top-left, holds whole, then clears and loops. A faint full mark sits underneath so the
// shape reads at 16px. Reduced motion gets a gentle pulse instead.
const W = 2000;
const H = 1254;
const PAD = 6; // quarters overlap slightly so no hairline seam shows once whole
const QUARTERS = [
  [-W / 2, -H / 2],
  [-PAD, -H / 2],
  [-PAD, -PAD],
  [-W / 2, -PAD],
] as const;

function Shape() {
  return (
    <>
      <path transform="matrix(0.1 0 0 -0.1 -1200 1200)" d={HALF} />
      <path transform="scale(-1 1) matrix(0.1 0 0 -0.1 -1200 1200)" d={HALF} />
    </>
  );
}

export function MarkLoader({ size = 24, label = "Loading", className }: { size?: number; label?: string; className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  return (
    <svg role="status" aria-label={label} viewBox={`${-W / 2} ${-H / 2} ${W} ${H}`} height={size} width={Math.round((size * W) / H)} fill="currentColor" className={cn("mark-loader shrink-0 text-ink", className)}>
      <defs>
        {QUARTERS.map(([x, y], i) => (
          <clipPath key={i} id={`${id}q${i}`}>
            <rect x={x} y={y} width={W / 2 + PAD} height={H / 2 + PAD} />
          </clipPath>
        ))}
      </defs>
      <g opacity={0.12}>
        <Shape />
      </g>
      <g className="mark-build">
        {QUARTERS.map((_, i) => (
          <g key={i} className={`mark-q mark-q${i}`}>
            <g clipPath={`url(#${id}q${i})`}>
              <Shape />
            </g>
          </g>
        ))}
      </g>
    </svg>
  );
}

// Centered in the viewport for route and first-paint waits; fades in only after 200ms (.late).
export function PageLoader() {
  return (
    <div className="late pointer-events-none fixed inset-0 z-10 grid place-items-center">
      <MarkLoader size={32} />
    </div>
  );
}
