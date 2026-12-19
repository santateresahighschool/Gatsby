"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarCheck, Clock3, ListOrdered, LogIn } from "lucide-react";
import { PillBar } from "@/ui/pill-bar";
import { isFeatureOn } from "@/features/settings/registry";
import { useSetting } from "@/features/settings/use-flags";

export const tabs = [
  { href: "/shifts", label: "Shifts", Icon: CalendarCheck },
  { href: "/hours", label: "Hours", Icon: Clock3 },
  { href: "/leaderboard", label: "Leaderboard", Icon: ListOrdered },
];

// Floating capsule, plus one round Check in button that only exists while a shift I am confirmed for is in its check-in window.
export function TabBar({ canScan, onActive }: { canScan: boolean; onActive?: () => void }) {
  const path = usePathname();
  const board = isFeatureOn(useSetting("feature.leaderboard"));
  return (
    <PillBar fixed tabs={tabs.filter((t) => board || t.href !== "/leaderboard").map((t) => ({ ...t, on: path.startsWith(t.href), onClick: path === t.href && onActive ? (e: React.MouseEvent) => (e.preventDefault(), onActive()) : undefined }))}>
      {canScan && (
        <Link
          href="/check-in"
          aria-label="Check in"
          className="pointer-events-auto grid size-[60px] shrink-0 place-items-center max-[299px]:size-11 rounded-full bg-accent text-white shadow-[0_6px_24px_oklch(0.5_0.13_290/0.3)] transition-transform ease-out-expo active:scale-95"
        >
          <LogIn size={24} strokeWidth={1.5} />
        </Link>
      )}
    </PillBar>
  );
}
