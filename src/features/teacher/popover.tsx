"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

export function Popover({
  trigger,
  children,
  align = "start",
  className,
}: {
  trigger: (open: boolean, toggle: () => void) => React.ReactNode;
  children: (close: () => void) => React.ReactNode;
  align?: "start" | "end";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key, true);
    return () => {
      document.removeEventListener("mousedown", down);
      document.removeEventListener("keydown", key, true);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      {trigger(open, () => setOpen((v) => !v))}
      {open && (
        <div
          data-popover
          className={cn(
            "rise absolute top-full z-40 mt-1 min-w-48 rounded-menu border border-line bg-bg p-1 shadow-[0_8px_24px_oklch(0_0_0/0.1)]",
            align === "end" ? "right-0" : "left-0",
            className,
          )}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export function MenuItem({
  children,
  onClick,
  active,
  hint,
}: {
  children: React.ReactNode;
  onClick: () => void;
  active?: boolean;
  hint?: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex h-7 w-full items-center justify-between gap-6 rounded-control px-2 text-left text-[13px] hover:bg-panel",
        active && "font-medium",
      )}
    >
      <span className="flex items-center gap-2">{children}</span>
      {hint}
    </button>
  );
}
