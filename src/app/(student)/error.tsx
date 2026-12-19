"use client";

import { useSyncExternalStore } from "react";
import { Button } from "@/ui/button";

const sub = (l: () => void) => {
  window.addEventListener("online", l);
  window.addEventListener("offline", l);
  return () => {
    window.removeEventListener("online", l);
    window.removeEventListener("offline", l);
  };
};

export default function Error({ reset }: { error: Error; reset: () => void }) {
  const online = useSyncExternalStore(sub, () => navigator.onLine, () => true);
  return (
    <div className="px-5 pt-24">
      <p className="text-ink-2">{online ? "Couldn't load. Try again." : "You're offline. Connect and try again."}</p>
      <Button size="lg" variant="primary" className="mt-4 w-auto" onClick={reset}>
        Retry
      </Button>
    </div>
  );
}
