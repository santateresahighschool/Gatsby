"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/ui/button";
import { cn } from "@/lib/cn";
import { useBack } from "./nav";
import { Popover } from "./popover";
import { SyncStatus } from "./sync-status";
import { useTeacher } from "./store";
import { Tip } from "./tip";

// The same 44px bar on every view: crumbs left, filters beside them, display and the one primary action on the right.
export type Crumb = string | { label: string; href?: string };

export function ViewHeader({
  crumbs,
  filters,
  display,
  switcher,
}: {
  crumbs: Crumb[];
  filters?: React.ReactNode;
  display?: React.ReactNode;
  switcher?: React.ReactNode;
}) {
  const { openCreate } = useTeacher();
  const { target, isRoot, back } = useBack();
  const trail = crumbs.map((c) => (typeof c === "string" ? { label: c } : c));
  return (
    <header className="flex h-11 shrink-0 items-center gap-3 border-b border-line px-4 max-[899px]:h-auto max-[899px]:min-h-14 max-[899px]:flex-wrap max-[899px]:gap-y-1 max-[899px]:py-2">
      {!isRoot && target && (
        <button
          onClick={back}
          aria-label={`Back to ${target.label}`}
          className="-ml-2 flex h-11 min-w-11 shrink-0 items-center gap-0.5 rounded-control pr-1 text-[17px] text-ink-2 active:bg-black/[0.04] min-[900px]:hidden"
        >
          <ChevronLeft size={24} strokeWidth={1.5} className="shrink-0" />
          <span className="max-w-[9rem] truncate">{target.label}</span>
        </button>
      )}
      <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1 text-[13px] max-[899px]:text-[17px] max-[899px]:font-semibold">
        {trail.map((c, i) => {
          const last = i === trail.length - 1;
          return (
            <span key={c.label + i} className={cn("min-w-0 items-center gap-1", last ? "flex" : "flex max-[899px]:hidden")}>
              {i > 0 && <ChevronRight size={12} strokeWidth={1.5} className="shrink-0 text-ink-3 max-[899px]:hidden" />}
              {last ? (
                <span data-view-title tabIndex={-1} aria-current="page" className="truncate font-medium outline-none">
                  {c.label}
                </span>
              ) : c.href ? (
                <Link href={c.href} className="truncate rounded-[4px] text-ink-2 hover:text-ink">
                  {c.label}
                </Link>
              ) : (
                <span className="truncate text-ink-2">{c.label}</span>
              )}
            </span>
          );
        })}
      </nav>
      <div className="flex items-center gap-1.5 max-[899px]:order-last max-[899px]:w-full max-[899px]:flex-wrap empty:hidden">{filters}</div>
      <div className="ml-auto flex items-center gap-2">
        <SyncStatus phone />
        <span className="contents max-[899px]:hidden">{display}</span>
        {switcher}
        <Tip label="New shift" k="C" align="end">
          <Button variant="primary" onClick={() => openCreate()} className="max-[899px]:h-11 max-[899px]:px-4 max-[899px]:text-[15px]">
            New shift
          </Button>
        </Tip>
      </div>
    </header>
  );
}

export function Chip({
  children,
  onClear,
  active,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { onClear?: () => void; active?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex h-7 max-[899px]:h-11 shrink-0 items-center rounded-control border border-line text-[12px] max-[899px]:text-[14px] text-ink-2 hover:bg-panel",
        active && "bg-panel text-ink",
      )}
    >
      <button {...rest} className={cn("flex h-full items-center gap-1.5 px-2", onClear && "pr-1")}>
        {children}
      </button>
      {onClear && (
        <button aria-label="Clear filter" onClick={onClear} className="mr-1 grid size-5 max-[899px]:size-9 place-items-center rounded-[4px] hover:bg-line">
          <X size={12} strokeWidth={1.5} />
        </button>
      )}
    </span>
  );
}

export function Segmented<T extends string>({
  items,
  value,
  onChange,
}: {
  items: { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div role="tablist" className="flex h-7 max-[899px]:h-11 items-center rounded-control bg-panel p-0.5">
      {items.map((it) => (
        <button
          key={it.id}
          role="tab"
          aria-selected={value === it.id}
          onClick={() => onChange(it.id)}
          className={cn(
            "h-6 rounded-[5px] px-2.5 text-[12px] max-[899px]:h-10 max-[899px]:px-3 max-[899px]:text-[14px] font-medium text-ink-2 transition-colors",
            value === it.id && "bg-bg text-ink shadow-[0_0_0_1px_var(--line)]",
          )}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

export function DisplayOptions({
  chips,
  onToggle,
}: {
  chips: { id: string; label: string; on: boolean }[];
  onToggle: (id: string) => void;
}) {
  return (
    <Popover
      align="end"
      className="w-72 p-3"
      trigger={(open, toggle) => (
        <Tip label="Display options" align="end">
          <Button variant="quiet" aria-expanded={open} onClick={toggle} className={cn(open && "bg-panel text-ink")}>
            <SlidersHorizontal size={15} strokeWidth={1.5} />
            Display
          </Button>
        </Tip>
      )}
    >
      {() => (
        <div className="flex flex-col gap-2">
          <span className="text-[12px] text-ink-3">Columns</span>
          <div className="flex flex-wrap gap-1.5">
            {chips.map((c) => (
              <button
                key={c.id}
                aria-pressed={c.on}
                onClick={() => onToggle(c.id)}
                className={cn(
                  "h-6 rounded-full border px-2.5 text-[12px] transition-colors",
                  c.on ? "border-transparent bg-wash font-medium text-accent" : "border-line text-ink-2 hover:bg-panel",
                )}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </Popover>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="px-4 py-10 text-[13px] text-ink-3">{children}</p>;
}
