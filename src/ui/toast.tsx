"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { dismiss, getToasts, pause, resume, setScope, subscribe, type ToastItem } from "@/lib/write";
import { cn } from "@/lib/cn";

// toast(), toast.success/error/info and write() live in src/lib/write.ts (ADR 0028); this renders them.
export { toast } from "@/lib/write";

const none: ToastItem[] = [];

export function Toaster() {
  const list = useSyncExternalStore(subscribe, getToasts, () => none);
  const path = usePathname();
  useEffect(() => setScope(path), [path]);
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+84px)] z-[60] flex flex-col items-center gap-2 px-4 lg:inset-x-auto lg:right-5 lg:bottom-5 lg:items-end lg:px-0"
    >
      {list.map((t) => (
        <Toast key={t.id} t={t} />
      ))}
    </div>
  );
}

// On phones a toast follows the finger down and goes past 40px; on the desktop hover holds it.
function Toast({ t }: { t: ToastItem }) {
  const el = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; dy: number } | null>(null);
  const move = (dy: number, settle: boolean) => {
    const s = el.current?.style;
    if (!s) return;
    s.transition = settle ? "transform var(--dur-2) var(--ease), opacity var(--dur-2) var(--ease)" : "none";
    s.transform = dy ? `translateY(${dy}px)` : "";
    s.opacity = dy ? String(Math.max(0, 1 - dy / 120)) : "";
  };
  return (
    <div
      ref={el}
      role={t.tone === "error" ? "alert" : undefined}
      onMouseEnter={() => pause(t.id)}
      onMouseLeave={() => resume(t.id)}
      onFocus={() => pause(t.id)}
      onBlur={() => resume(t.id)}
      onPointerDown={(e) => {
        if (e.pointerType === "mouse") return;
        drag.current = { y: e.clientY, dy: 0 };
        pause(t.id);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        d.dy = Math.max(0, e.clientY - d.y);
        move(d.dy, false);
      }}
      onPointerUp={() => {
        const d = drag.current;
        drag.current = null;
        if (!d) return;
        if (d.dy > 40) return dismiss(t.id);
        move(0, true);
        resume(t.id);
      }}
      onPointerCancel={() => {
        drag.current = null;
        move(0, true);
        resume(t.id);
      }}
      className="enter-up pointer-events-auto flex w-fit max-w-[calc(100vw-32px)] touch-none items-center gap-4 rounded-full bg-ink py-1.5 pr-2 pl-4 text-[15px] text-bg shadow-[0_6px_18px_oklch(0_0_0/0.16)] lg:w-auto lg:min-w-64 lg:touch-auto lg:justify-between lg:gap-6 lg:rounded-menu lg:px-3.5 lg:py-2.5 lg:text-[13px]"
    >
      <span className="flex min-w-0 items-center gap-2">
        {t.tone === "error" && <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-bad" />}
        <span className={cn(t.tone === "error" && "line-clamp-2")}>{t.text}</span>
      </span>
      {t.action && (
        <button
          className="-my-3 -mr-2 lg:-mr-3 grid min-h-11 shrink-0 place-items-center rounded-full px-3 text-[15px] font-medium lg:text-[13px] text-[oklch(0.8_0.08_290)] active:bg-white/10"
          onClick={() => {
            dismiss(t.id);
            t.action?.run();
          }}
        >
          {t.action.label}
        </button>
      )}
    </div>
  );
}
