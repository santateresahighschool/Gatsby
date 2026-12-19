"use client";

import { useState } from "react";
import { signOut } from "@/features/auth/actions";
import { cn } from "@/lib/cn";
import { Sheet } from "@/ui/drawer";
import { FLUSH_SHEET } from "./fmt";
import { useViewer } from "./viewer";

export function Header({ title }: { title: string }) {
  const [open, setOpen] = useState(false);
  const me = useViewer();
  const initials = me.name.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
  return (
    <header className="flex items-center justify-between px-5 pt-[calc(env(safe-area-inset-top)+20px)] pb-1 min-[900px]:pt-6">
      <h1 className="display text-[28px] leading-9">{title}</h1>
      <button
        aria-label="Account"
        onClick={() => setOpen(true)}
        className="grid size-11 place-items-center rounded-full bg-panel text-[16px] font-medium text-ink-2 active:opacity-60 min-[900px]:hidden"
      >
        {initials}
      </button>
      <Sheet open={open} onOpenChange={setOpen} title="Account" className={FLUSH_SHEET}>
        <div className="flex flex-col gap-2">
          <div className="flex h-[52px] items-center justify-between rounded-sheet bg-panel px-4">
            <span className="truncate font-medium">{me.name}</span>
            {me.grade && <span className="num shrink-0 pl-3 text-ink-2">Grade {me.grade}</span>}
          </div>
          <form action={signOut}>
            <button type="submit" className="flex h-[52px] w-full items-center rounded-sheet bg-panel px-4 text-bad active:opacity-60">
              Sign out
            </button>
          </form>
        </div>
      </Sheet>
    </header>
  );
}

export function Pills<T extends string>({
  items,
  value,
  onChange,
}: {
  items: { id: T; label: string; count?: number }[];
  value: T;
  onChange: (v: T) => void;
}) {
  // Arrow keys move between tabs, and only the selected tab sits in the tab order (the tablist pattern).
  const step = (e: React.KeyboardEvent, i: number) => {
    const to = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : null;
    if (to === null) return;
    e.preventDefault();
    const next = items[(to + items.length) % items.length];
    onChange(next.id);
    (e.currentTarget.parentElement?.children[items.indexOf(next)] as HTMLElement | undefined)?.focus();
  };
  return (
    <div role="tablist" className="flex gap-1 px-4 pt-3 pb-1 min-[900px]:px-5">
      {items.map((i, n) => (
        <button
          key={i.id}
          role="tab"
          aria-selected={value === i.id}
          tabIndex={value === i.id ? 0 : -1}
          onClick={() => onChange(i.id)}
          onKeyDown={(e) => step(e, n)}
          className={cn(
            "h-11 rounded-full px-4 text-[16px] font-medium transition-colors active:opacity-60 min-[900px]:h-9",
            value === i.id ? "bg-panel text-ink" : "text-ink-3 min-[900px]:hover:bg-panel/60 min-[900px]:hover:text-ink-2",
          )}
        >
          {i.label}
          {!!i.count && <span className="num ml-1.5 text-ink-3">{i.count}</span>}
        </button>
      ))}
    </div>
  );
}
