"use client";

import { useEffect, useRef, useState } from "react";
import { Kbd } from "@/ui/kbd";
import { cn } from "@/lib/cn";

// Opens after a mouse rests on the control for half a second, or at once on keyboard focus. Touch never opens it: a tap on a
// phone fires an emulated hover that CSS :hover would keep stuck on screen, so the pointer type is read here instead.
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
  const [open, setOpen] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const hide = () => {
    window.clearTimeout(timer.current);
    setOpen(false);
  };
  return (
    <span
      className={cn("relative inline-flex", className)}
      onPointerEnter={(e) => {
        if (e.pointerType !== "mouse") return;
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setOpen(true), 500);
      }}
      onPointerLeave={hide}
      onPointerDown={hide}
      onFocus={(e) => e.target.matches(":focus-visible") && setOpen(true)}
      onBlur={hide}
      onKeyDown={(e) => e.key === "Escape" && hide()}
    >
      {children}
      <span
        role="tooltip"
        className={cn(
          "pointer-events-none absolute top-full z-50 mt-1.5 flex h-6 items-center gap-1.5 rounded-[5px] bg-ink px-2 text-[12px] whitespace-nowrap text-bg transition-opacity",
          open ? "opacity-100" : "opacity-0",
          align === "end" ? "right-0" : "left-1/2 -translate-x-1/2",
        )}
      >
        {label}
        {k && <Kbd className="border-white/20 bg-transparent text-white/70">{k}</Kbd>}
      </span>
    </span>
  );
}
