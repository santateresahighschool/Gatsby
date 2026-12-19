"use client";

import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { BookOpen, Calendar, FileScan, Inbox, ListChecks, LogOut, Monitor, PanelLeftClose, PanelLeftOpen, Search, Settings, Sun, Users } from "lucide-react";
import { signOut } from "@/features/auth/actions";
import { useFlag } from "@/features/settings/use-flags";
import { useDeviceChoice, useMod } from "@/lib/device";
import { cn } from "@/lib/cn";
import { Kbd } from "@/ui/kbd";
import { RailBrand, RailRow } from "@/ui/rail";
import { useSchoolName } from "./school-identity";
import { SyncStatus } from "./sync-status";
import { useTeacher } from "./store";
import { Tip } from "./tip";

// Whether the left sidebar is folded to icons. It is a per-device choice, and `[` flips it from the keyboard.
export function useRail() {
  const [state, set] = useDeviceChoice("rail", "open", ["open", "shut"]);
  return [state === "shut", () => set(state === "shut" ? "open" : "shut")] as const;
}

const row = "flex h-7 w-full items-center gap-2 rounded-control px-2 text-[13px] text-ink-2 hover:bg-black/[0.04]";
const label = "flex-1 truncate text-left group-data-[rail=shut]/rail:sr-only";

// The console's desktop sidebar: the school's mark over its name, search, the places, and a fold button. Resting on a row for a
// moment shows its name and the keys that reach it, which is also how a folded sidebar says what each icon is.
export function Sidebar() {
  const t = useTeacher();
  const schoolName = useSchoolName();
  const mod = useMod();
  const [shut, toggle] = useRail();
  const Fold = shut ? PanelLeftOpen : PanelLeftClose;
  return (
    <aside data-rail={shut ? "shut" : "open"} className={cn("group/rail hidden shrink-0 flex-col px-2 pt-2 pb-2 min-[900px]:flex", shut ? "w-12" : "w-56")}>
      <div className="flex items-start justify-between group-data-[rail=shut]/rail:flex-col group-data-[rail=shut]/rail:items-stretch">
        <div className="min-w-0 flex-1">
          <RailBrand name={schoolName} />
        </div>
        <Tip label={shut ? "Show sidebar" : "Hide sidebar"} k="[" side="right" className="mt-3 shrink-0 group-data-[rail=shut]/rail:mt-0">
          <button onClick={toggle} aria-label={shut ? "Show sidebar" : "Hide sidebar"} className="flex size-7 items-center justify-center rounded-control text-ink-3 hover:bg-black/[0.04] hover:text-ink">
            <Fold size={15} strokeWidth={1.5} />
          </button>
        </Tip>
      </div>
      <Tip label="Search" k={`${mod}K`} side="right" className="mt-1 flex w-full">
        <button onClick={() => t.setPaletteOpen(true)} className={row}>
          <Search size={15} strokeWidth={1.5} className="shrink-0 text-ink-3" />
          <span className={label}>Search</span>
          <Kbd className="group-data-[rail=shut]/rail:hidden">{mod}K</Kbd>
        </button>
      </Tip>
      <Suspense fallback={<div className="flex-1" />}>
        <Rail />
      </Suspense>
    </aside>
  );
}

function Rail() {
  const t = useTeacher();
  const pathname = usePathname();
  const kiosk = useFlag("kiosk");

  const is = (path: string) => (path === "/teacher" ? pathname === path : pathname.startsWith(path));
  const tip = (name: string, k: string | undefined, child: React.ReactNode) => (
    <Tip label={name} k={k} side="right" className="flex w-full">
      {child}
    </Tip>
  );

  return (
    <nav className="mt-2 flex flex-1 flex-col gap-0.5">
      {tip("Today", "G T", <RailRow href="/teacher" icon={Sun} active={is("/teacher")}>Today</RailRow>)}
      {tip("Review", "G R", <RailRow href="/teacher/review" icon={Inbox} active={is("/teacher/review")} badge={t.reviewCount}>Review</RailRow>)}
      {tip("Signups", "G S", <RailRow href="/teacher/signups" icon={ListChecks} active={is("/teacher/signups")}>Signups</RailRow>)}
      {tip("Calendar", "G C", <RailRow href="/teacher/calendar" icon={Calendar} active={is("/teacher/calendar")}>Calendar</RailRow>)}
      {tip("People", "G U", <RailRow href="/teacher/students" icon={Users} active={is("/teacher/students")}>People</RailRow>)}
      {tip("Paper", "G P", <RailRow href="/teacher/paper" icon={FileScan} active={is("/teacher/paper")}>Paper</RailRow>)}
      {kiosk && tip("Kiosk", undefined, <RailRow href="/kiosk" icon={Monitor}>Kiosk</RailRow>)}

      <div className="mt-auto flex flex-col gap-0.5">
        <div className="group-data-[rail=shut]/rail:hidden">
          <SyncStatus />
        </div>
        {tip("Settings", "G ,", <RailRow href="/teacher/settings" icon={Settings} active={pathname.startsWith("/teacher/settings")}>Settings</RailRow>)}
        {tip("Docs", undefined, (
          <a href="/docs" target="_blank" rel="noopener" className={row}>
            <BookOpen size={15} strokeWidth={1.5} className="shrink-0 text-ink-3" />
            <span className={label}>Docs</span>
          </a>
        ))}
        <form action={signOut}>
          <button type="submit" className={row}>
            <LogOut size={15} strokeWidth={1.5} className="shrink-0 text-ink-3" />
            <span className={label}>Sign out</span>
          </button>
        </form>
      </div>
    </nav>
  );
}
