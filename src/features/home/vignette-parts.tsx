// Pieces shared by the front page's vignettes: the fixed stage, the sheet look and a decorative QR.
import { cn } from "@/lib/cn";
import s from "./vignettes.module.css";

export const sheet = "absolute rounded-[12px] border border-line bg-bg shadow-[0_1px_2px_oklch(0.2_0.01_285/0.06),0_8px_24px_-12px_oklch(0.2_0.01_285/0.18)]"; // token-ok: soft sheet shadow

// Every vignette sits on a 300 by 196 stage that the module scales up. It is aria-hidden because the section text says the same in words.
export function Stage({ children }: { children: React.ReactNode }) {
  return (
    <div aria-hidden className={cn(s.stage, "text-[12px] leading-4 tabular-nums select-none")}>
      {children}
    </div>
  );
}

// A made-up pattern shaped like a QR code but with no valid code inside it: the three corner marks are alternating rings instead of the real 1:1:3:1:1 mark, so no camera locks on.
function pattern() {
  const n = 25;
  let seed = 7;
  const next = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  const corner = (x: number, y: number) => (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9);
  let d = "";
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) if (!corner(x, y) && next() > 0.5) d += `M${x} ${y}h1v1h-1z`;
  const ring = (x: number, y: number, size: number) => `M${x} ${y}h${size}v${size}h-${size}zM${x + 1} ${y + 1}v${size - 2}h${size - 2}v-${size - 2}z`;
  for (const [cx, cy] of [
    [0, 0],
    [n - 7, 0],
    [0, n - 7],
  ])
    d += ring(cx, cy, 7) + ring(cx + 2, cy + 2, 3);
  return { d, n };
}

export function FakeQr({ size }: { size: number }) {
  const { d, n } = pattern();
  return (
    <svg viewBox={`0 0 ${n} ${n}`} width={size} height={size} shapeRendering="crispEdges" fill="currentColor" fillRule="evenodd">
      <path d={d} />
    </svg>
  );
}
