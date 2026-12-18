"use client";

import { Suspense, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Calendar, Inbox, ListChecks, ListFilter, Monitor, Settings, Sun, Users, type LucideIcon } from "lucide-react";
import { signOut } from "@/features/auth/actions";
import type { ShiftWithCounts, SignupRow, StudentWithHours } from "@/db/types";
import { cn } from "@/lib/cn";
import { Kbd } from "@/ui/kbd";
import { useFlag } from "@/features/settings/use-flags";
import { CreateShift } from "@/features/calendar/create-shift";
import { Palette } from "@/features/palette/palette";
import { ShortcutSheet } from "./shortcuts";
import { TeacherProvider, useTeacher } from "./store";
import { closeTopLayer, useHotkeys } from "./use-hotkeys";

type Props = {
  clubName: string;
  goal: number;
  shifts: ShiftWithCounts[];
  signups: SignupRow[];
  students: StudentWithHours[];
  children: React.ReactNode;
};

export function TeacherShell({ children, ...data }: Props) {
  return (
    <TeacherProvider {...data}>
      <Frame>{children}</Frame>
    </TeacherProvider>
  );
}

const GO: Record<string, string> = {
  t: "/teacher",
  r: "/teacher/review",
  s: "/teacher/signups",
  c: "/teacher/calendar",
  u: "/teacher/students",
  ",": "/teacher/settings",
};

function Frame({ children }: { children: React.ReactNode }) {
  const t = useTeacher();
  const router = useRouter();
  const pathname = usePathname();
  const pending = useRef<number | null>(null);

  const go = (key: string) => (e: KeyboardEvent) => {
    if (pending.current === null) return false;
    window.clearTimeout(pending.current);
    pending.current = null;
    e.preventDefault();
    router.push(GO[key]);
    return true;
  };

  useHotkeys({
    "mod+k": (e) => {
      e.preventDefault();
      t.setPaletteOpen(!t.paletteOpen);
    },
    g: () => {
      if (pending.current !== null) window.clearTimeout(pending.current);
      pending.current = window.setTimeout(() => (pending.current = null), 1200);
    },
    t: (e) => void go("t")(e),
    r: (e) => void go("r")(e),
    s: (e) => void go("s")(e),
    u: (e) => void go("u")(e),
    ",": (e) => void go(",")(e),
    c: (e) => {
      if (go("c")(e)) return;
      e.preventDefault();
      t.openCreate();
    },
    "?": (e) => {
      e.preventDefault();
      t.setHelpOpen(true);
    },
    escape: () => {
      if (closeTopLayer()) return;
      if (/^\/teacher\/students\/.+/.test(pathname)) router.push("/teacher/students");
    },
  });

  return (
    <div className="teacher flex h-dvh bg-panel text-ink">
      <aside className="flex w-56 shrink-0 flex-col px-2 pt-2 pb-2">
        <div className="flex h-9 items-center gap-2 px-2 text-[13px] font-medium">
          <span className="size-4 rounded-[4px] bg-ink" />
          {t.clubName}
        </div>
        <Suspense fallback={<div className="flex-1" />}>
          <Rail />
        </Suspense>
      </aside>
      <main className="relative my-2 mr-2 flex min-w-0 flex-1 flex-col overflow-hidden rounded-menu border border-line bg-bg">
        {children}
      </main>
      <CreateShift />
      <Palette />
      <ShortcutSheet open={t.helpOpen} onOpenChange={t.setHelpOpen} />
    </div>
  );
}

function Rail() {
  const t = useTeacher();
  const pathname = usePathname();
  const view = useSearchParams().get("view");
  const kiosk = useFlag("kiosk");
  const behindPace = useFlag("behind_pace");

  const is = (path: string, v?: string) => {
    if (path === "/teacher") return pathname === path;
    if (!pathname.startsWith(path)) return false;
    const special = path === "/teacher/signups" ? "missing" : path === "/teacher/students" ? "behind-pace" : null;
    return v ? view === v : view !== special;
  };

  return (
    <nav className="mt-3 flex flex-1 flex-col gap-0.5">
      <Row href="/teacher" icon={Sun} active={is("/teacher")}>Today</Row>
      <Row href="/teacher/review" icon={Inbox} active={is("/teacher/review")} badge={t.reviewCount}>Review</Row>
      <Row href="/teacher/signups" icon={ListChecks} active={is("/teacher/signups")}>Signups</Row>
      <Row href="/teacher/calendar" icon={Calendar} active={is("/teacher/calendar")}>Calendar</Row>
      <Row href="/teacher/students" icon={Users} active={is("/teacher/students")}>Students</Row>

      <div className="mt-5 mb-1 px-2 text-[12px] text-ink-3">Views</div>
      <Row href="/teacher/signups?view=missing" icon={ListFilter} active={is("/teacher/signups", "missing")}>Missing check-out</Row>
      {behindPace && <Row href="/teacher/students?view=behind-pace" icon={ListFilter} active={is("/teacher/students", "behind-pace")}>Behind pace</Row>}

      <div className="mt-auto flex flex-col gap-0.5">
        <Row href="/teacher/settings" icon={Settings} active={pathname.startsWith("/teacher/settings")}>Settings</Row>
        {kiosk && <Row href="/kiosk" icon={Monitor}>Kiosk</Row>}
        <button
          onClick={() => t.setPaletteOpen(true)}
          className="flex h-7 items-center justify-between rounded-control px-2 text-[13px] text-ink-2 hover:bg-black/[0.04]"
        >
          Search
          <Kbd>⌘K</Kbd>
        </button>
        <form action={signOut}>
          <button type="submit" className="flex h-7 w-full items-center rounded-control px-2 text-[13px] text-ink-2 hover:bg-black/[0.04]">
            Sign out
          </button>
        </form>
      </div>
    </nav>
  );
}

function Row({
  href,
  icon: Icon,
  active,
  badge,
  children,
}: {
  href: string;
  icon: LucideIcon;
  active?: boolean;
  badge?: number;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-7 items-center gap-2 rounded-control px-2 text-[13px] text-ink-2 hover:bg-black/[0.04]",
        active && "bg-black/[0.06] font-medium text-ink hover:bg-black/[0.06]",
      )}
    >
      <Icon size={15} strokeWidth={1.5} className="shrink-0 text-ink-3" />
      <span className="flex-1 truncate">{children}</span>
      {!!badge && <span className="num rounded-full bg-black/[0.06] px-1.5 text-[11px] leading-4 text-ink-2">{badge}</span>}
    </Link>
  );
}
