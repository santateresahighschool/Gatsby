import { Kbd } from "@/ui/kbd";
import { cn } from "@/lib/cn";

export function Tip({
  label,
  k,
  children,
  align = "center",
  className,
}: {
  label: string;
  k?: string;
  children: React.ReactNode;
  align?: "center" | "end";
  className?: string;
}) {
  return (
    <span className={cn("group/tip relative inline-flex", className)}>
      {children}
      <span
        role="tooltip"
        className={cn(
          "pointer-events-none absolute top-full z-50 mt-1.5 flex h-6 items-center gap-1.5 rounded-[5px] bg-ink px-2 text-[12px] whitespace-nowrap text-bg opacity-0 transition-opacity delay-0 duration-150 group-hover/tip:opacity-100 group-hover/tip:delay-500",
          align === "end" ? "right-0" : "left-1/2 -translate-x-1/2",
        )}
      >
        {label}
        {k && <Kbd className="border-white/20 bg-transparent text-white/70">{k}</Kbd>}
      </span>
    </span>
  );
}
