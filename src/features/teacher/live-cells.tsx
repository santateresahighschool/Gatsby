"use client";

import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { cn } from "@/lib/cn";
import { PauseToggle, useCheckinPaused } from "./pause-toggle";

// Opens in a new tab so the console stays beside the door screen.
export function KioskLink({ shiftId, className }: { shiftId: string; className?: string }) {
  return (
    <Link
      href={`/kiosk/${shiftId}`}
      target="_blank"
      rel="noopener"
      className={cn("relative z-10 flex items-center gap-1 rounded-control px-2 text-[12px] text-ink-2 hover:bg-line hover:text-ink", className)}
    >
      Open kiosk
      <ExternalLink size={11} strokeWidth={1.5} className="text-ink-3" />
    </Link>
  );
}

// The two grid cells at the right of a live row: the kiosk link with pause and resume, then how many are here, or "Paused" in amber.
export function LiveCells({ shiftId, here }: { shiftId: string; here: number }) {
  const [paused, setPaused] = useCheckinPaused(shiftId);
  return (
    <>
      <span className="flex items-center justify-end gap-0.5 whitespace-nowrap max-[899px]:hidden">
        <PauseToggle shiftId={shiftId} paused={paused} setPaused={setPaused} />
        <KioskLink shiftId={shiftId} />
      </span>
      <span className={cn("num text-right max-[899px]:hidden", paused ? "text-warn" : "text-ink-2")}>{paused ? "Paused" : `${here} here`}</span>
    </>
  );
}
