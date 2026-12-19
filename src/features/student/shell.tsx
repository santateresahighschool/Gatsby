"use client";

import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { ScanLine } from "lucide-react";
import { useEffect, ViewTransition } from "react";
import { signOut } from "@/features/auth/actions";
import { isFeatureOn } from "@/features/settings/registry";
import { useSetting } from "@/features/settings/use-flags";
import { cn } from "@/lib/cn";
import { RailRow } from "@/ui/rail";
import { Mark } from "@/ui/wordmark";
import { TabBar, tabs } from "./tab-bar";

// A phone app sits in the background for hours, so spots left and hours are fetched again when it comes back after a minute away.
function useRefreshOnReturn() {
  const router = useRouter();
  useEffect(() => {
    let left = 0;
    const on = () => {
      if (document.visibilityState === "hidden") left = Date.now();
      else if (left && Date.now() - left > 60_000) router.refresh();
    };
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, [router]);
}

// The student frame. On a phone it is one centered column with the floating tab bar; from 900px up it is the console's frame:
// a sidebar and a bordered main panel, with the content in a wide centered column.
export function StudentShell({ school, name, grade, canScan, loading, children }: { school: string; name: string; grade: number | null; canScan: boolean; loading?: boolean; children?: React.ReactNode }) {
  const path = usePathname();
  const board = isFeatureOn(useSetting("feature.leaderboard"));
  useRefreshOnReturn();
  return (
    <div className="student flex h-dvh bg-panel max-[899px]:mx-auto max-[899px]:max-w-[430px] max-[899px]:bg-bg">
      <aside className="hidden w-56 shrink-0 flex-col px-2 pt-2 pb-2 min-[900px]:flex">
        <Link href="/shifts" className="flex flex-col gap-2 px-2 pt-3 pb-2">
          <Mark className="h-7 self-start text-ink" />
          <span className="truncate text-[13px] text-ink-2">{school}</span>
        </Link>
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
        <main className="scroll-y relative min-w-0 flex-1 bg-bg pb-32 min-[900px]:my-2 min-[900px]:mr-2 min-[900px]:rounded-menu min-[900px]:border min-[900px]:border-line min-[900px]:pb-16">
          <div className="mx-auto w-full min-[900px]:max-w-[1000px] min-[900px]:px-5">{children}</div>
        </main>
      </ViewTransition>
      {!loading && (
        <div className="min-[900px]:hidden">
          <TabBar canScan={canScan} />
        </div>
      )}
    </div>
  );
}
