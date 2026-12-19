import { twMerge } from "tailwind-merge";

type Variant = "primary" | "ink" | "quiet" | "outline";
type Size = "sm" | "row" | "md" | "lg" | "sheet" | "pill";

const variants: Record<Variant, string> = {
  primary: "bg-accent text-white hover:bg-[oklch(0.46_0.13_290)]",
  ink: "bg-ink text-bg hover:bg-[oklch(0.3_0.01_285)]",
  quiet: "text-ink-2 hover:bg-panel hover:text-ink",
  outline: "border border-line bg-bg text-ink hover:bg-panel",
};

// Below 900px a row action is drawn 36px tall and reaches 44px with an invisible hit area.
const reach = "max-[899px]:after:absolute max-[899px]:after:inset-x-0 max-[899px]:after:-inset-y-1 max-[899px]:after:content-['']";
const sizes: Record<Size, string> = {
  sm: "h-7 rounded-control px-2.5 text-[13px] gap-1.5",
  // A row action: 28px on the desktop, 36px at 15px on a phone.
  row: `h-7 rounded-control px-3 text-[13px] gap-1.5 max-[899px]:h-9 max-[899px]:text-[15px] ${reach}`,
  md: "h-9 rounded-control px-3 text-[13px] gap-2",
  lg: "h-[52px] rounded-sheet px-5 text-base gap-3 w-full",
  // Full-width and tall inside a phone sheet, a normal 36px button inside the desktop dialog.
  sheet: "h-[52px] rounded-sheet px-5 text-base gap-3 w-full min-[900px]:h-9 min-[900px]:w-auto min-[900px]:rounded-control min-[900px]:px-4 min-[900px]:text-[13px] min-[900px]:gap-2",
  pill: "hit h-11 rounded-full px-5 text-base gap-2 w-full",
};

const base = "relative inline-flex items-center justify-center font-medium whitespace-nowrap transition-[transform,background-color,color] active:scale-[0.98]";

// The look of a Button, for a link that must look like one. The link itself takes focus, so Tab reaches it.
export function buttonVariants({ variant = "quiet", size = "sm", className }: { variant?: Variant; size?: Size; className?: string } = {}) {
  return twMerge(base, variants[variant], sizes[size], className);
}
