"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/ui/button";
import { TOUR_PREFIX, TOUR_START } from "./tour-steps";

// Settings row that runs the first-run tour again: clears the done flag, then opens Today with ?tour=start.
export function ReplayTour() {
  const router = useRouter();
  function replay() {
    try {
      for (const k of Object.keys(localStorage)) if (k.startsWith(TOUR_PREFIX)) localStorage.removeItem(k);
    } catch {
      // Without storage the tour has no flag to clear and starts anyway.
    }
    router.push(`/teacher?tour=${TOUR_START}`);
  }
  return (
    <section className="mb-8">
      <h2 className="mb-1 px-2 text-[13px] text-ink-3 md:text-[12px]">Getting started</h2>
      <div className="divide-y divide-line">
        <div className="flex min-h-11 items-center justify-between gap-3 rounded-control px-2 py-1 text-[15px] md:min-h-9 md:text-[13px]">
          <span>Tour of the console</span>
          <Button onClick={replay} className="h-11 md:h-7">Replay tour</Button>
        </div>
      </div>
    </section>
  );
}
