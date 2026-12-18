"use client";

import { cn } from "@/lib/cn";

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn("relative h-5 w-8 rounded-full transition-colors duration-150 before:absolute before:-inset-3 before:content-['']", checked ? "bg-accent" : "bg-[oklch(0.9_0.004_85)]")}
    >
      <span
        className={cn(
          "absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow-[0_1px_2px_oklch(0_0_0/0.2)] transition-transform duration-150 ease-out-expo",
          checked && "translate-x-3",
        )}
      />
    </button>
  );
}
