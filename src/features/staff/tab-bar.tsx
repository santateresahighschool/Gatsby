"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { CalendarCheck, CalendarPlus, Clock3 } from "lucide-react";
import { cn } from "@/lib/cn";
import { useHotkeys } from "@/features/teacher/use-hotkeys";

const tabs = [
  { href: "/duties", label: "Duties", Icon: CalendarCheck },
  { href: "/duties/open", label: "Open", Icon: CalendarPlus },
  { href: "/duties/hours", label: "Hours", Icon: Clock3 },
];

// The student capsule with the staff tabs; 1, 2 and 3 switch tabs on a laptop.
export function TabBar() {
  const path = usePathname();
  const router = useRouter();
  const go = (i: number) => () => router.push(tabs[i].href);
  useHotkeys({ "1": go(0), "2": go(1), "3": go(2) });
  return (
    <>
      <div aria-hidden className="pointer-events-none fixed inset-x-0 bottom-0 z-20 h-[calc(env(safe-area-inset-bottom)+104px)] bg-gradient-to-t from-bg from-55% to-transparent" />
      <nav className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+8px)] z-30 flex items-center justify-center px-4">
        <div className="pointer-events-auto flex h-[60px] items-center gap-1 rounded-full border border-line bg-bg p-1.5 shadow-[0_6px_24px_oklch(0_0_0/0.07)]">
          {tabs.map(({ href, label, Icon }, i) => {
            const on = href === "/duties" ? path === "/duties" : path.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                title={`${label} (${i + 1})`}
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
      </nav>
    </>
  );
}
