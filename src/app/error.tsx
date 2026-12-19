"use client";

import { useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { Button } from "@/ui/button";
import { buttonVariants } from "@/ui/button-styles";
import { Wordmark } from "@/ui/wordmark";

const sub = (l: () => void) => {
  window.addEventListener("online", l);
  window.addEventListener("offline", l);
  return () => {
    window.removeEventListener("online", l);
    window.removeEventListener("offline", l);
  };
};

// No marketing header here: this page shows to signed-in people too, and "/" sends them to their own home.
export default function ErrorPage({ error, retry }: { error: Error; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  const online = useSyncExternalStore(sub, () => navigator.onLine, () => true);
  return (
    <main className="student mx-auto flex min-h-dvh max-w-[430px] flex-col items-center justify-center gap-4 px-6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-center">
      <Wordmark className="text-[28px]" />
      <h1 className="display text-[28px] leading-9">{online ? "That didn't load." : "You're offline."}</h1>
      {!online && <p className="text-ink-2">Reconnect, then try again.</p>}
      <Button size="lg" variant="ink" onClick={retry}>
        Try again
      </Button>
      <Link href="/" className={buttonVariants({ variant: "outline", size: "lg" })}>
        Go home
      </Link>
    </main>
  );
}
