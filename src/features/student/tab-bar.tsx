"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarCheck, Clock3, ListOrdered, ScanLine } from "lucide-react";
import { cn } from "@/lib/cn";
import { isFeatureOn } from "@/features/settings/registry";
import { useSetting } from "@/features/settings/use-flags";

const tabs = [
  { href: "/shifts", label: "Shifts", Icon: CalendarCheck },
  { href: "/hours", label: "Hours", Icon: Clock3 },
  { href: "/leaderboard", label: "Leaderboard", Icon: ListOrdered },
];

// Floating capsule, plus one round Scan button that only exists while a shift I am confirmed for is in its check-in window.
export function TabBar({ canScan }: { canScan: boolean }) {
  const path = usePathname();
  const board = isFeatureOn(useSetting("feature.leaderboard"));
  return (
    <>
    <div aria-hidden className="pointer-events-none fixed inset-x-0 bottom-0 z-20 h-[calc(env(safe-area-inset-bottom)+104px)] bg-gradient-to-t from-bg from-55% to-transparent" />
    <nav className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+8px)] z-30 flex items-center justify-center gap-2 px-4">
      <div className="pointer-events-auto flex h-[60px] items-center gap-1 rounded-full border border-line bg-bg p-1.5 shadow-[0_6px_24px_oklch(0_0_0/0.07)]">
        {tabs.filter((t) => board || t.href !== "/leaderboard").map(({ href, label, Icon }) => {
          const on = path.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={on ? "page" : undefined}
              className={cn(
                "flex h-12 min-w-[76px] flex-col items-center justify-center gap-0.5 rounded-full px-3 text-[12px] font-medium transition-colors duration-150",
                on ? "bg-black/[0.05] text-ink" : "text-ink-3",
              )}
            >
              <Icon size={20} strokeWidth={1.5} />
              {label}
            </Link>
          );
        })}
      </div>
      {canScan && (
        <Link
          href="/check-in"
          aria-label="Scan"
          className="pointer-events-auto grid size-[60px] place-items-center rounded-full bg-accent text-white shadow-[0_6px_24px_oklch(0.5_0.13_290/0.3)] transition-transform duration-150 ease-out-expo active:scale-95"
        >
          <ScanLine size={24} strokeWidth={1.5} />
        </Link>
      )}
    </nav>
    </>
  );
}
