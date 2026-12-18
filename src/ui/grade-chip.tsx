import { cn } from "@/lib/cn";

// The grade (9 to 12) as a small tabular chip beside a name, where the Grade column is not on screen.
export function GradeChip({ grade, className }: { grade: number | null; className?: string }) {
  if (!grade) return null;
  return <span className={cn("num inline-grid h-4 min-w-5 place-items-center rounded-[4px] bg-panel px-1 align-[1px] text-[11px] leading-none font-medium text-ink-3", className)}>{grade}</span>;
}
