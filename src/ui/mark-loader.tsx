import { cn } from "@/lib/cn";
import { MARK_BOTTOM, MARK_TOP } from "./wordmark";

// The mark comes together while something loads: the upper piece eases in from the upper left and the lower piece from the
// lower right, so the two meet along the wavy gap and close into the S, hold whole, then clear and loop. A faint full mark
// sits underneath so the shape reads at 16px. Reduced motion gets a gentle pulse instead.
export function MarkLoader({ size = 24, label = "Loading", className }: { size?: number; label?: string; className?: string }) {
  return (
    <svg role="status" aria-label={label} viewBox="0 0 100 100" height={size} width={size} fill="currentColor" className={cn("mark-loader shrink-0 overflow-visible text-ink", className)}>
      <g opacity={0.12}>
        <path d={MARK_TOP} />
        <path d={MARK_BOTTOM} />
      </g>
      <g className="mark-build">
        <path className="mark-top" d={MARK_TOP} />
        <path className="mark-bottom" d={MARK_BOTTOM} />
      </g>
    </svg>
  );
}
