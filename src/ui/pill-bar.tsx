"use client";

import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

export type PillTab = { label: string; Icon: LucideIcon; on: boolean; href?: string; onClick?: (e: React.MouseEvent) => void; badge?: number; title?: string };

// The one phone tab bar: a floating capsule of icons, labelled for screen readers and long-press, separated by space instead of lines.
// `fixed` floats it over a scrolling page with a fade behind it; otherwise it sits in flow at the bottom of a full-height shell.
export function PillBar({ tabs, fixed, className, children }: { tabs: PillTab[]; fixed?: boolean; className?: string; children?: React.ReactNode }) {
  const item = "relative grid h-12 w-14 place-items-center max-[299px]:h-11 max-[299px]:w-10 rounded-full transition-colors active:scale-[0.96]";
  const bar = (
    <nav
      aria-label="Sections"
      className={cn(
        "flex items-center justify-center gap-3 px-5 max-[299px]:gap-1.5 max-[299px]:px-1",
        fixed ? "pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+12px)] z-30" : "shrink-0 pt-2 pb-[calc(env(safe-area-inset-bottom)+12px)]",
        className,
      )}
    >
      <div className="pointer-events-auto flex h-[60px] items-center gap-1 rounded-full bg-bg p-1.5 max-[299px]:h-[52px] max-[299px]:p-1 shadow-[0_8px_28px_oklch(0_0_0/0.10),0_0_0_1px_oklch(0_0_0/0.03)]">
        {tabs.map(({ label, Icon, on, href, onClick, badge, title }) => {
          const body = (
            <>
              <Icon size={22} strokeWidth={on ? 2 : 1.5} />
              {!!badge && (
                <span className="num absolute top-1 right-2 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[11px] leading-none font-medium text-white">
                  {badge}
                </span>
              )}
            </>
          );
          const cls = cn(item, on ? "bg-black/[0.06] text-ink" : "text-ink-3");
          return href ? (
            <Link key={label} href={href} onClick={onClick} aria-label={badge ? `${label}, ${badge}` : label} title={title ?? label} aria-current={on ? "page" : undefined} className={cls}>
              {body}
            </Link>
          ) : (
            <button key={label} type="button" onClick={onClick} aria-label={badge ? `${label}, ${badge}` : label} title={title ?? label} className={cls}>
              {body}
            </button>
          );
        })}
      </div>
      {children}
    </nav>
  );
  if (!fixed) return bar;
  return (
    <>
      <div aria-hidden className="pointer-events-none fixed inset-x-0 bottom-0 z-20 h-[calc(env(safe-area-inset-bottom)+104px)] bg-gradient-to-t from-bg from-55% to-transparent" />
      {bar}
    </>
  );
}
