"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, X } from "lucide-react";
import { useSyncExternalStore } from "react";
import { isStandalone, useDeviceChoice } from "@/lib/device";
import { Button } from "@/ui/button";

// Safari or Chrome on an iPhone, or Chrome on Android; an app's in-app browser cannot add to the Home Screen, so it never sees the line, nor do Edge, Samsung Internet and Opera on Android, whose menus the guide does not draw.
const IN_APP = /FxiOS|EdgiOS|OPiOS|GSA\/|FBAN|FBAV|Instagram|Snapchat|Line\/|; wv\)|EdgA|SamsungBrowser|OPR\//;
const phone = (ua: string) => (/iPhone|iPod/.test(ua) && /Safari\//.test(ua)) || (/Android/.test(ua) && /Chrome\//.test(ua));
const eligible = () => phone(navigator.userAgent) && !IN_APP.test(navigator.userAgent) && !isStandalone();
const noop = () => () => {};

// A signed-in student on a phone browser sees this one line, which opens the drawn guide, until they close it (ADR 0069). It floats above the tab bar, because after hydration it would otherwise push every row down as the student taps.
export function InstallHint() {
  const show = useSyncExternalStore(noop, eligible, () => false);
  const [seen, setSeen] = useDeviceChoice("install-hint", "new", ["new", "closed"]);
  // The Leaderboard pins the student's own row in the same spot above the tab bar, so the line stays off that tab.
  const board = usePathname().startsWith("/leaderboard");
  if (!show || seen === "closed" || board) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+84px)] z-30 mx-auto max-w-[430px] px-5 min-[900px]:hidden">
      <div className="pointer-events-auto flex items-center gap-2 rounded-control border border-line bg-panel py-1 pl-3 text-[13px] text-ink-2">
        <Link href="/docs/home-screen" className="flex min-h-11 min-w-0 flex-1 items-center gap-1 font-medium text-ink active:opacity-60">
          Add Gatsby to your Home Screen
          <ChevronRight size={14} aria-hidden className="shrink-0 text-ink-3" />
        </Link>
        <Button aria-label="Close" className="size-11 shrink-0 px-0" onClick={() => setSeen("closed")}>
          <X size={16} aria-hidden />
        </Button>
      </div>
    </div>
  );
}
