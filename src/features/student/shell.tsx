"use client";

import { usePathname, useRouter } from "next/navigation";
import { ScanLine } from "lucide-react";
import { useEffect, useRef, ViewTransition } from "react";
import { signOut } from "@/features/auth/actions";
import { isFeatureOn } from "@/features/settings/registry";
import { useSetting } from "@/features/settings/use-flags";
import { cn } from "@/lib/cn";
import { RailBrand, RailRow } from "@/ui/rail";
import { toast } from "@/ui/toast";
import { leavesPage, onReturn } from "./offline";
import { useMainScroll } from "./shell-scroll";
import { TabBar, tabs } from "./tab-bar";

// A phone app sits in the background for hours, so spots left and hours are fetched again when it comes back after a minute away.
// With no network the refresh waits for the "online" event, because a failed refresh replaces the app with the browser's offline page.
function useRefreshOnReturn() {
  const router = useRouter();
  useEffect(() => {
    let left = 0;
    let waiting = false;
    const back = (leftAt: number) => {
      const next = onReturn({ leftAt, now: Date.now(), online: navigator.onLine });
      if (next === "refresh") router.refresh();
      else if (next === "wait") waiting = true;
    };
    const on = () => {
      if (document.visibilityState === "hidden") left = Date.now();
      else back(left);
    };
    // A page restored from the back/forward cache never ran a visibilitychange, so its age is unknown: treat it as long gone.
    const show = (e: PageTransitionEvent) => e.persisted && back(1);
    const online = () => {
      if (!waiting) return;
      waiting = false;
      router.refresh();
    };
    document.addEventListener("visibilitychange", on);
    window.addEventListener("pageshow", show);
    window.addEventListener("online", online);
    return () => {
      document.removeEventListener("visibilitychange", on);
      window.removeEventListener("pageshow", show);
      window.removeEventListener("online", online);
    };
  }, [router]);
}

// With no network a tap on a tab or link would load a new page and land on the browser's offline page with no way back, so it stays put and says why.
function stayWhenOffline(e: React.MouseEvent) {
  if (navigator.onLine) return;
  const a = (e.target as Element).closest?.("a[href]") as HTMLAnchorElement | null;
  if (!a || !leavesPage({ href: a.href, download: a.hasAttribute("download") }, location.href)) return;
  e.preventDefault();
  e.stopPropagation();
  toast.info("You're offline");
}

// The student frame. On a phone it is one centered column with the floating tab bar; from 900px up it is the console's frame:
// a sidebar and a bordered main panel, with the content in a wide centered column.
export function StudentShell({ school, name, grade, canScan, loading, children }: { school: string; name: string; grade: number | null; canScan: boolean; loading?: boolean; children?: React.ReactNode }) {
  const path = usePathname();
  const board = isFeatureOn(useSetting("feature.leaderboard"));
  useRefreshOnReturn();
  const main = useRef<HTMLElement>(null);
  const { onActiveTab, indicator } = useMainScroll(main);
  return (
    <div onClickCapture={stayWhenOffline} className="student flex h-dvh bg-panel max-[899px]:mx-auto max-[899px]:max-w-[430px] max-[899px]:bg-bg">
      <aside className="hidden w-56 shrink-0 flex-col px-2 pt-2 pb-2 min-[900px]:flex">
        <RailBrand name={school} href="/shifts" />
        <nav aria-label="Sections" className="mt-2 flex flex-col gap-0.5">
          {tabs.filter((n) => board || loading || n.href !== "/leaderboard").map(({ href, label, Icon }) => (
            <div key={href} className={cn(loading && href === "/leaderboard" && "invisible")}>
              <RailRow href={href} icon={Icon} active={path.startsWith(href)}>
                {label}
              </RailRow>
            </div>
          ))}
          {canScan && (
            <RailRow href="/check-in" icon={ScanLine}>
              Scan
            </RailRow>
          )}
        </nav>
        <div className="mt-auto flex flex-col gap-0.5">
          <div className="flex h-7 items-center justify-between px-2 text-[13px]">
            <span className="truncate font-medium">{name}</span>
            {grade && <span className="num shrink-0 pl-2 text-ink-3">Grade {grade}</span>}
          </div>
          <form action={signOut}>
            <button type="submit" className="flex h-7 w-full items-center rounded-control px-2 text-[13px] text-ink-2 hover:bg-black/[0.04]">
              Sign out
            </button>
          </form>
        </div>
      </aside>
      <ViewTransition>
        <main ref={main} className="scroll-y relative min-w-0 flex-1 bg-bg pb-32 min-[900px]:my-2 min-[900px]:mr-2 min-[900px]:rounded-menu min-[900px]:border min-[900px]:border-line min-[900px]:pb-16">
          <div className="mx-auto w-full min-[900px]:max-w-[1000px] min-[900px]:px-5">{children}</div>
        </main>
      </ViewTransition>
      {indicator}
      {!loading && (
        <div className="min-[900px]:hidden">
          <TabBar canScan={canScan} onActive={onActiveTab} />
        </div>
      )}
    </div>
  );
}
