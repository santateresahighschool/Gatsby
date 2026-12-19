"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

export function Popover({
  trigger,
  children,
  align = "start",
  className,
  rootClassName,
  above,
}: {
  above?: boolean; // for a trigger pinned to the bottom of the screen: always open upward, since the tab bar hides what opens below
  rootClassName?: string;
  trigger: (open: boolean, toggle: () => void) => React.ReactNode;
  children: (close: () => void) => React.ReactNode;
  align?: "start" | "end";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [up, setUp] = useState(false);

  // Opens upward when the menu would run past the bottom of the screen or of the sheet it sits in, and the top has more room.
  useLayoutEffect(() => {
    if (!open || !root.current || !menu.current) return;
    const at = root.current.getBoundingClientRect();
    const box = root.current.closest("[role=dialog]")?.getBoundingClientRect();
    const floor = Math.min(window.innerHeight, box?.bottom ?? Infinity) - 8;
    const ceiling = Math.max(0, box?.top ?? 0) + 8;
    const need = menu.current.offsetHeight + 4;
    setUp(at.bottom + need > floor && at.top - ceiling > floor - at.bottom);
  }, [open]);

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
    <div ref={root} className={cn("relative", rootClassName)}>
      {trigger(open, () => setOpen((v) => !v))}
      {open && (
        <div
          data-popover
          ref={menu}
          className={cn(
            "rise absolute z-40 min-w-48 max-h-[60dvh] overflow-y-auto rounded-menu border border-line bg-bg p-1 shadow-[0_8px_24px_oklch(0_0_0/0.1)]",
            up || above ? "bottom-full mb-1" : "top-full mt-1",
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
