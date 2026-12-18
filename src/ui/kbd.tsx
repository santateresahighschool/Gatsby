import { cn } from "@/lib/cn";

export function Kbd({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        "inline-flex h-4 min-w-4 items-center justify-center rounded-[4px] border border-line bg-bg px-1 font-sans text-[11px] leading-none font-medium text-ink-3",
        className,
      )}
    >
      {children}
    </kbd>
  );
}
