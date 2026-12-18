"use client";

import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { Sheet } from "@/ui/drawer";

export function Header({ title, initials = "JL" }: { title: string; initials?: string }) {
  const [open, setOpen] = useState(false);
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
            <span className="font-medium">Jordan Lee</span>
            <span className="text-ink-3 num">Grade 11</span>
          </div>
          <Link href="/" className="flex h-14 items-center border-t border-line text-[16px] text-bad">
            Sign out
          </Link>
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
