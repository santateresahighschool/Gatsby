"use client";

import { usePathname, useRouter } from "next/navigation";
import { CalendarCheck, CalendarPlus, Clock3 } from "lucide-react";
import { PillBar } from "@/ui/pill-bar";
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
    <PillBar
      fixed
      tabs={tabs.map((t, i) => ({ ...t, title: `${t.label} (${i + 1})`, on: t.href === "/duties" ? path === "/duties" : path.startsWith(t.href) }))}
    />
  );
}
