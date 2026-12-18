"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { Mark } from "@/ui/wordmark";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Calendar, FileScan, Inbox, ListChecks, ListFilter, Ellipsis, Monitor, Receipt, Search, Settings, Sun, Users, type LucideIcon } from "lucide-react";
import { signOut } from "@/features/auth/actions";
import type { ShiftWithCounts, SignupRow, StudentWithHours } from "@/db/types";
import { cn } from "@/lib/cn";
import { redo, undo } from "@/lib/write";
import { Kbd } from "@/ui/kbd";
import { Sheet } from "@/ui/drawer";
import { useFlag } from "@/features/settings/use-flags";
import { CreateShift } from "@/features/calendar/create-shift";
import { Palette } from "@/features/palette/palette";
import { ShortcutSheet } from "./shortcuts";
import { TeacherProvider, useTeacher } from "./store";
import { NavTracker, useBack } from "./nav";
import { SwipeBack } from "./swipe-back";
import { SyncStatus } from "./sync-status";
import { closeTopLayer, layerOpen, useHotkeys } from "./use-hotkeys";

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
      <Nav>{children}</Nav>
    </TeacherProvider>
  );
}

// Every console screen has a way back: the header arrow, Esc, and an edge swipe in the installed app.
function Nav({ children }: { children: React.ReactNode }) {
  const main = useRef<HTMLElement>(null);
  const { isRoot, back } = useBack();
  return (
    <>
      <NavTracker />
      <SwipeBack target={main} />
      <Frame main={main} onBack={isRoot ? undefined : back}>
        {children}
      </Frame>
    </>
  );
}

const GO: Record<string, string> = {
  t: "/teacher",
  r: "/teacher/review",
  s: "/teacher/signups",
  c: "/teacher/calendar",
  u: "/teacher/students",
  p: "/teacher/paper",
  m: "/teacher/purchases",
  ",": "/teacher/settings",
};

function Frame({ children, main, onBack }: { children: React.ReactNode; main: React.RefObject<HTMLElement | null>; onBack?: () => void }) {
  const t = useTeacher();
  const router = useRouter();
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
    ...Object.fromEntries(Object.keys(GO).filter((k) => k !== "c").map((k) => [k, (e: KeyboardEvent) => void go(k)(e)])),
    c: (e) => {
      if (go("c")(e)) return;
      e.preventDefault();
      t.openCreate();
    },
    // One undo stack for the whole console (ADR 0028): Z or ⌘Z undoes, with Shift it redoes.
    z: (e) => {
      if (e.repeat) return;
      void (e.shiftKey ? redo() : undo());
    },
    "mod+z": (e) => {
      const el = e.target;
      if (el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName))) return;
      if (layerOpen()) return;
      e.preventDefault();
      if (e.repeat) return;
      void (e.shiftKey ? redo() : undo());
    },
    "?": (e) => {
      e.preventDefault();
      t.setHelpOpen(true);
    },
    escape: () => {
      if (closeTopLayer()) return;
      onBack?.();
    },
  });

  // The pending review count rides in the tab title, "(5) Review · Gatsby", so a background tab still says there is work.
  const count = t.reviewCount;
  useEffect(() => {
    const paint = () => {
      const bare = document.title.replace(/^\(\d+\) /, "");
      const want = count ? `(${count}) ${bare}` : bare;
      if (document.title !== want) document.title = want;
    };
    paint();
    const seen = new MutationObserver(paint);
    seen.observe(document.head, { childList: true, characterData: true, subtree: true });
    return () => seen.disconnect();
  }, [count]);

  // Esc in a field lets go of the field first, so the next Esc can close a layer or go back.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const f = document.activeElement;
      if (e.key !== "Escape" || e.isComposing || layerOpen() || !(f instanceof HTMLElement)) return;
      if (f.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(f.tagName)) f.blur();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="teacher flex h-dvh flex-col bg-panel text-ink min-[900px]:flex-row">
      <div className="flex min-h-0 flex-1">
      <aside className="hidden w-56 shrink-0 flex-col px-2 pt-2 pb-2 min-[900px]:flex">
        <div className="flex h-9 items-center gap-2 px-2 text-[13px] font-semibold">
          <span className="flex w-[15px] shrink-0 justify-center">
            <Mark className="h-[10px]" />
          </span>
          <span className="truncate">{t.clubName}</span>
        </div>
        <button
          onClick={() => t.setPaletteOpen(true)}
          className="mt-1 flex h-7 items-center gap-2 rounded-control px-2 text-[13px] text-ink-2 hover:bg-black/[0.04]"
        >
          <Search size={15} strokeWidth={1.5} className="shrink-0 text-ink-3" />
          <span className="flex-1 text-left">Search</span>
          <Kbd>⌘K</Kbd>
        </button>
        <Suspense fallback={<div className="flex-1" />}>
          <Rail />
        </Suspense>
      </aside>
      <main ref={main} className="relative flex min-w-0 flex-1 flex-col overflow-hidden bg-bg max-[899px]:pt-[env(safe-area-inset-top)] min-[900px]:my-2 min-[900px]:mr-2 min-[900px]:rounded-menu min-[900px]:border min-[900px]:border-line">
        {children}
      </main>
      </div>
      <Suspense fallback={null}>
        <TabBar />
      </Suspense>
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
    <nav className="mt-2 flex flex-1 flex-col gap-0.5">
      <Row href="/teacher" icon={Sun} active={is("/teacher")}>Today</Row>
      <Row href="/teacher/review" icon={Inbox} active={is("/teacher/review")} badge={t.reviewCount}>Review</Row>
      <Row href="/teacher/signups" icon={ListChecks} active={is("/teacher/signups")}>Signups</Row>
      <Row href="/teacher/calendar" icon={Calendar} active={is("/teacher/calendar")}>Calendar</Row>
      <Row href="/teacher/students" icon={Users} active={is("/teacher/students")}>Students</Row>
      <Row href="/teacher/paper" icon={FileScan} active={is("/teacher/paper")}>Paper</Row>
      <Row href="/teacher/purchases" icon={Receipt} active={is("/teacher/purchases")}>Purchases</Row>

      <div className="mt-5 mb-1 px-2 text-[12px] text-ink-3">Views</div>
      <Row href="/teacher/signups?view=missing" icon={ListFilter} active={is("/teacher/signups", "missing")}>Missing check-out</Row>
      {behindPace && <Row href="/teacher/students?view=behind-pace" icon={ListFilter} active={is("/teacher/students", "behind-pace")}>Behind pace</Row>}

      <div className="mt-auto flex flex-col gap-0.5">
        <SyncStatus />
        <Row href="/teacher/settings" icon={Settings} active={pathname.startsWith("/teacher/settings")}>Settings</Row>
        {kiosk && <Row href="/kiosk" icon={Monitor}>Kiosk</Row>}
        <form action={signOut}>
          <button type="submit" className="flex h-7 w-full items-center gap-2 rounded-control px-2 text-[13px] text-ink-2 hover:bg-black/[0.04]">
            <span aria-hidden className="w-[15px] shrink-0" />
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

const TABS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/teacher", label: "Today", icon: Sun },
  { href: "/teacher/review", label: "Review", icon: Inbox },
  { href: "/teacher/signups", label: "Signups", icon: ListChecks },
  { href: "/teacher/calendar", label: "Calendar", icon: Calendar },
];

// Phones and small tablets get a bottom tab bar in the thumb zone; the rest lives behind More.
function TabBar() {
  const t = useTeacher();
  const pathname = usePathname();
  const kiosk = useFlag("kiosk");
  const [more, setMore] = useState(false);
  const on = (href: string) => (href === "/teacher" ? pathname === href : pathname.startsWith(href));
  const inMore = pathname.startsWith("/teacher/students") || pathname.startsWith("/teacher/paper") || pathname.startsWith("/teacher/purchases") || pathname.startsWith("/teacher/settings");
  const tab = "relative flex h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-ink-3 active:scale-[0.98]";
  const close = () => setMore(false);
  const link = "flex h-12 items-center gap-3 rounded-control px-2 text-[16px] text-ink";
  return (
    <>
      <nav aria-label="Sections" className="flex shrink-0 border-t border-line bg-panel pb-[env(safe-area-inset-bottom)] min-[900px]:hidden">
        {TABS.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} aria-current={on(href) ? "page" : undefined} className={cn(tab, on(href) && "text-ink")}>
            <Icon size={20} strokeWidth={1.5} />
            {label}
            {href === "/teacher/review" && !!t.reviewCount && <span className="num absolute top-1.5 left-1/2 ml-2 rounded-full bg-black/[0.08] px-1.5 text-[11px] leading-4 text-ink-2">{t.reviewCount}</span>}
          </Link>
        ))}
        <button onClick={() => setMore(true)} aria-label="More" className={cn(tab, inMore && "text-ink")}>
          <Ellipsis size={20} strokeWidth={1.5} />
          More
        </button>
      </nav>
      <Sheet open={more} onOpenChange={setMore} title="More">
        <div className="flex flex-col">
          <Link href="/teacher/students" onClick={close} className={link}><Users size={20} strokeWidth={1.5} className="text-ink-3" />Students</Link>
          <Link href="/teacher/paper" onClick={close} className={link}><FileScan size={20} strokeWidth={1.5} className="text-ink-3" />Paper</Link>
          <Link href="/teacher/purchases" onClick={close} className={link}><Receipt size={20} strokeWidth={1.5} className="text-ink-3" />Purchases</Link>
          <Link href="/teacher/signups?view=missing" onClick={close} className={link}><ListFilter size={20} strokeWidth={1.5} className="text-ink-3" />Missing check-out</Link>
          <Link href="/teacher/settings" onClick={close} className={link}><Settings size={20} strokeWidth={1.5} className="text-ink-3" />Settings</Link>
          {kiosk && <Link href="/kiosk" onClick={close} className={link}><Monitor size={20} strokeWidth={1.5} className="text-ink-3" />Kiosk</Link>}
          <form action={signOut}>
            <button type="submit" className={cn(link, "w-full text-ink-2")}>Sign out</button>
          </form>
        </div>
      </Sheet>
    </>
  );
}
