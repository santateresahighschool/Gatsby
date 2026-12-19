"use client";

import { useCallback, useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import { write } from "@/lib/write";
import { Tip } from "./tip";
import { setCheckinPaused } from "@/features/kiosk/actions";

// Whether this shift's check-in is paused, read from the kiosk's own poll (the one place the flag is served) when the row appears
// and again whenever the tab regains focus, since the kiosk screen may have paused or resumed it from the door.
export function useCheckinPaused(shiftId: string) {
  const [paused, setPaused] = useState<boolean | null>(null);
  const read = useCallback(() => {
    fetch(`/kiosk/${shiftId}/live`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((b: { paused?: boolean } | null) => b && setPaused(b.paused === true), () => {});
  }, [shiftId]);
  useEffect(() => {
    read();
    addEventListener("focus", read);
    return () => removeEventListener("focus", read);
  }, [read]);
  return [paused, setPaused] as const;
}

// Today's live row: stop or restart check-in without leaving the console. Pausing kills every code already shown, a photo of the screen included.
export function PauseToggle({ shiftId, paused, setPaused }: { shiftId: string; paused: boolean | null; setPaused: (v: boolean) => void }) {
  if (paused === null) return null;
  const flip = (to: boolean) =>
    write({
      label: to ? "Check-in paused. Codes on the screen no longer work." : "Check-in resumed.",
      key: `kiosk:${shiftId}:pause`,
      apply: () => setPaused(to),
      revert: () => setPaused(!to),
      commit: () => setCheckinPaused(shiftId, to),
      undoCommit: () => setCheckinPaused(shiftId, !to),
      fail: to ? "Could not pause check-in" : "Could not resume check-in",
    });
  const Icon = paused ? Play : Pause;
  const label = paused ? "Resume check-in" : "Pause check-in";
  return (
    <Tip label={label} align="end" className="relative z-10">
      <button onClick={() => void flip(!paused)} aria-label={label} className="flex h-6 items-center rounded-control px-1.5 text-ink-3 hover:bg-line hover:text-ink">
        <Icon size={13} strokeWidth={1.5} />
      </button>
    </Tip>
  );
}
