"use client";

import { useState } from "react";
import { signOut } from "@/features/auth/actions";
import { cn } from "@/lib/cn";
import { Sheet } from "@/ui/drawer";
import { useViewer } from "./viewer";

export function Header({ title }: { title: string }) {
  const [open, setOpen] = useState(false);
  const me = useViewer();
  const initials = me.name.split(" ").filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
  return (
    <header className="flex items-center justify-between px-5 pt-[calc(env(safe-area-inset-top)+20px)] pb-1">
      <h1 className="display text-[28px] leading-9">{title}</h1>
      <button
        aria-label="Account"
        onClick={() => setOpen(true)}
        className="grid size-9 place-items-center rounded-full bg-panel text-[13px] font-medium text-ink-2"
      >
        {initials}
      </button>
      <Sheet open={open} onOpenChange={setOpen} title="Account">
        <div className="flex flex-col">
          <div className="flex h-14 items-center justify-between text-[16px]">
            <span className="font-medium">{me.name}</span>
            {me.grade && <span className="text-ink-3 num">Grade {me.grade}</span>}
          </div>
          <form action={signOut} className="border-t border-line">
            <button type="submit" className="flex h-14 w-full items-center text-[16px] text-bad">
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
  items: { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div role="tablist" className="flex gap-1 px-4 pt-3 pb-1">
      {items.map((i) => (
        <button
          key={i.id}
          role="tab"
          aria-selected={value === i.id}
          onClick={() => onChange(i.id)}
          className={cn(
            "h-9 rounded-full px-4 text-[15px] font-medium transition-colors duration-150",
            value === i.id ? "bg-panel text-ink" : "text-ink-3",
          )}
        >
          {i.label}
        </button>
      ))}
    </div>
  );
}
