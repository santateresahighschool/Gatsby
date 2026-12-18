import { cn } from "@/lib/cn";

export function Wordmark({ className }: { className?: string }) {
  return (
    <span role="img" aria-label="Gatsby" className={cn("wordmark inline-block whitespace-nowrap", className)}>
      <span aria-hidden>Gatsby</span>
    </span>
  );
}
