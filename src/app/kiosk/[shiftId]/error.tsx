"use client";

import { useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { Button } from "@/ui/button";
import { buttonVariants } from "@/ui/button-styles";

const sub = (l: () => void) => {
  window.addEventListener("online", l);
  window.addEventListener("offline", l);
  return () => {
    window.removeEventListener("online", l);
    window.removeEventListener("offline", l);
  };
};

// A shift that will not load usually means the wrong shift, so the way out is the picker, with a retry when the network is the cause.
export default function KioskError({ error, retry }: { error: Error; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  const online = useSyncExternalStore(sub, () => navigator.onLine, () => true);
  return (
    <main className="student mx-auto flex min-h-dvh max-w-[430px] flex-col items-center justify-center gap-4 px-6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-center">
      <h1 className="display text-[28px] leading-9">{online ? "That shift isn't available." : "You're offline."}</h1>
      {!online && <p className="text-ink-2">Reconnect, then try again.</p>}
      {!online && (
        <Button size="lg" variant="ink" onClick={retry}>
          Try again
        </Button>
      )}
      <Link href="/kiosk" className={buttonVariants({ variant: online ? "ink" : "outline", size: "lg" })}>
        Pick a shift
      </Link>
    </main>
  );
}
