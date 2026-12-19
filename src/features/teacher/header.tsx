"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight, Plus, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/ui/button";
import { Kbd } from "@/ui/kbd";
import { cn } from "@/lib/cn";
import { useBack } from "./nav";
import { Popover } from "./popover";
import { RailToggle } from "./right-rail";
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
  switcherTop,
  desktopOnly,
}: {
  desktopOnly?: boolean;
  /** On a phone the switcher sits on the title row, at the right, instead of on a row of its own. */
  switcherTop?: boolean;
  crumbs: Crumb[];
  filters?: React.ReactNode;
  display?: React.ReactNode;
  switcher?: React.ReactNode;
}) {
  const { openCreate } = useTeacher();
  const { target, isRoot, back } = useBack();
  const pathname = usePathname();
  const trail = crumbs.map((c) => (typeof c === "string" ? { label: c } : c));
  // New shift only shows where shifts are listed (a quiet round plus on a phone); C and the palette work everywhere.
  const showCreate = CREATE_SHIFT_ON.includes(pathname);
  const big = isRoot || !target;
  return (
    <header className="flex h-11 shrink-0 items-center gap-3 border-b border-line px-4 max-[899px]:h-auto max-[899px]:flex-wrap max-[899px]:gap-x-2 max-[899px]:gap-y-4 max-[899px]:border-b-0 max-[899px]:px-5 max-[899px]:pt-4 max-[899px]:pb-3">
      {!big && (
        <button
          onClick={back}
          aria-label={`Back to ${target.label}`}
          className="-ml-3 flex h-11 min-w-11 shrink-0 items-center gap-0.5 rounded-control pr-1 text-[17px] text-ink-2 active:bg-black/[0.04] min-[900px]:hidden"
        >
          <ChevronLeft size={24} strokeWidth={1.5} className="shrink-0" />
          <span className="max-w-[9rem] truncate max-[359px]:hidden">{target.label}</span>
        </button>
      )}
      <nav
        aria-label="Breadcrumb"
        className={cn(
          "flex min-w-0 items-center gap-1 text-[13px] max-[899px]:flex-1",
          big ? "max-[899px]:display max-[899px]:text-[28px] max-[899px]:leading-9 max-[359px]:text-[22px]" : "max-[899px]:text-[17px] max-[899px]:font-semibold",
        )}
      >
        {trail.map((c, i) => {
          const last = i === trail.length - 1;
          return (
            <span key={c.label + i} className={cn("items-center gap-1", last ? "flex min-w-0" : "flex shrink-0 max-[899px]:hidden")}>
              {i > 0 && <ChevronRight size={12} strokeWidth={1.5} className="shrink-0 text-ink-3 max-[899px]:hidden" />}
              {last ? (
                <span data-view-title tabIndex={-1} aria-current="page" className="truncate font-medium outline-none max-[899px]:font-semibold">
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
      <div className={cn("flex items-center gap-1.5 max-[899px]:order-6 max-[899px]:flex-wrap max-[899px]:gap-2 empty:hidden", desktopOnly && "max-[899px]:hidden")}>{filters}</div>
      <div className="ml-auto flex items-center gap-2 max-[899px]:contents">
        <span className="empty:hidden max-[899px]:order-2">
          <SyncStatus phone />
        </span>
        <span className="contents max-[899px]:hidden">{display}</span>
        <RailToggle />
        {switcher && <span className={cn("flex", switcherTop ? SWITCHER_TOP : "max-[899px]:order-5")}>{switcher}</span>}
        <span className={cn("max-[899px]:order-3", !showCreate && "max-[899px]:hidden")}>
          {showCreate && (
            <Tip label="New shift" k="C" align="end" className="max-[899px]:hidden">
              <Button variant="primary" data-tour="new-shift" onClick={() => openCreate()} className="max-[899px]:hidden">
                New shift
              </Button>
            </Tip>
          )}
          <button
            onClick={() => openCreate()}
            aria-label="New shift"
            data-tour="new-shift"
            className="-mr-1 grid size-11 place-items-center rounded-full bg-panel text-ink active:scale-[0.96] min-[900px]:hidden"
          >
            <Plus size={22} strokeWidth={1.75} />
          </button>
        </span>
        {((switcher && !switcherTop) || (filters && !desktopOnly)) && <span aria-hidden className="hidden max-[899px]:order-4 max-[899px]:block max-[899px]:basis-full" />}
      </div>
    </header>
  );
}

// Compact pill on the title row, left of the plus, so the title keeps its room down to 320px.
const SWITCHER_TOP =
  "max-[899px]:order-2 max-[899px]:[&_[role=tab]]:h-8 max-[899px]:[&_[role=tab]]:px-3 max-[899px]:[&_[role=tab]]:text-[15px] max-[359px]:[&_[role=tab]]:px-2 max-[899px]:[&_[role=tablist]]:h-10";

const CREATE_SHIFT_ON = ["/teacher", "/teacher/calendar", "/teacher/signups"];

export function Chip({
  children,
  onClear,
  active,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { onClear?: () => void; active?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex h-7 max-w-80 min-w-0 items-center rounded-control border border-line text-[12px] text-ink-2 hover:bg-panel max-[899px]:h-11 max-[899px]:rounded-full max-[899px]:border-0 max-[899px]:bg-panel max-[899px]:px-2 max-[899px]:text-[15px]",
        active && "bg-panel text-ink",
      )}
    >
      <button {...rest} title={typeof children === "string" ? children : undefined} className={cn("flex h-full min-w-0 items-center gap-1.5 px-2", onClear && "pr-1")}>
        <span className="truncate">{children}</span>
      </button>
      {onClear && (
        <button aria-label="Clear filter" onClick={onClear} className="mr-1 grid size-5 shrink-0 max-[899px]:size-9 place-items-center rounded-[4px] hover:bg-line">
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
    <div role="tablist" className="flex h-7 items-center rounded-control bg-panel p-0.5 max-[899px]:h-11 max-[899px]:rounded-full max-[899px]:p-1">
      {items.map((it) => (
        <button
          key={it.id}
          role="tab"
          aria-selected={value === it.id}
          onClick={() => onChange(it.id)}
          className={cn(
            "h-6 rounded-[5px] px-2.5 text-[12px] font-medium text-ink-2 transition-colors max-[899px]:h-9 max-[899px]:rounded-full max-[899px]:px-4 max-[899px]:text-[15px]",
            value === it.id && "bg-bg text-ink shadow-[0_0_0_1px_var(--line)] max-[899px]:shadow-[0_1px_3px_oklch(0_0_0/0.08)]",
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

// One line, then the one button that fixes it, with its key.
export function Empty({ children, action, k, onAction }: { children: React.ReactNode; action?: string; k?: string; onAction?: () => void }) {
  return (
    <div className="flex flex-col items-start gap-3 px-4 py-10 text-[13px] text-ink-3 max-[899px]:px-5 max-[899px]:text-[15px]">
      <p>{children}</p>
      {action && onAction && (
        <Button variant="outline" onClick={onAction} className="max-[899px]:h-11 max-[899px]:px-4">
          {action}
          {k && <Kbd className="max-[899px]:hidden">{k}</Kbd>}
        </Button>
      )}
    </div>
  );
}
