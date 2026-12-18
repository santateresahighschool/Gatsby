"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { getSync, subscribe, type SyncState } from "@/lib/write";
import { useDelayed, Spinner } from "@/ui/feedback";
import { cn } from "@/lib/cn";

const idle: SyncState = { pending: 0, queued: 0, offline: false };

export function usePendingWrites(): SyncState {
  return useSyncExternalStore(subscribe, getSync, () => idle);
}

// Whether writes reached the server. Desktop rail: Saving, then Saved for 2s, or Offline with the
// count waiting. Phone header: only Saving and Offline, because there is no room for calm news.
export function SyncStatus({ phone }: { phone?: boolean }) {
  const { pending, queued, offline } = usePendingWrites();
  const saving = useDelayed(pending + queued > 0);
  const [saved, setSaved] = useState(false);
  const was = useRef(0);
  useEffect(() => {
    const done = was.current > 0 && pending === 0 && !offline;
    was.current = pending;
    if (!done) return;
    const show = window.setTimeout(() => setSaved(true), 0);
    const hide = window.setTimeout(() => setSaved(false), 2000);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(hide);
    };
  }, [pending, offline]);

  const state = offline ? "offline" : saving ? "saving" : saved && !phone ? "saved" : null;
  return (
    <span
      role="status"
      className={cn(
        "flex items-center gap-2 text-ink-3",
        phone ? "text-[13px] min-[900px]:hidden" : "h-7 px-2 text-[13px]",
        !state && (phone ? "hidden" : "invisible"),
      )}
    >
      {state === "saving" && <Spinner />}
      {state === "saved" && <span aria-hidden className="size-1.5 rounded-full bg-ink-3" />}
      {state === "offline" && <span aria-hidden className="size-1.5 rounded-full bg-warn" />}
      {state === "saving" ? "Saving" : state === "saved" ? "Saved" : state === "offline" ? (queued ? `Offline, ${queued} waiting` : "Offline") : null}
    </span>
  );
}
