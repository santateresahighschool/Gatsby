"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { ChevronRight } from "lucide-react";
import { Switch } from "@/ui/switch";
import { toast } from "@/ui/toast";
import { claimSubscription, disableReminders, enableReminders, readMode, unblockSteps } from "./push";

const quiet = () => () => {};

// The reminders row. On an iPhone Safari tab it points to the Home Screen guide; elsewhere without web push it shows the fallback.
export function RemindToggle({ className = "mt-8", fallback = null }: { className?: string; fallback?: React.ReactNode } = {}) {
  const mode = useSyncExternalStore(quiet, readMode, () => "hidden" as const);
  const [state, setState] = useState<"checking" | "off" | "on" | "unsupported" | "blocked">("checking");

  useEffect(() => {
    if (mode !== "ready") return;
    navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => {
        const on = !!sub && Notification.permission === "granted";
        if (on) void claimSubscription(sub);
        setState(on ? "on" : "off");
      })
      .catch(() => setState("unsupported"));
  }, [mode]);

  async function change(on: boolean) {
    setState(on ? "on" : "off");
    if (!on) {
      try {
        await disableReminders();
        toast("Reminders off");
      } catch {
        setState("on");
        toast("Couldn't turn off reminders");
      }
      return;
    }
    const result = await enableReminders();
    if (result === "on") {
      toast("Reminders on. You'll get a nudge a day and 2 hours before each shift.");
      return;
    }
    if (result === "denied") {
      setState("blocked");
      toast("Notifications are blocked");
    } else {
      setState("off");
      if (result === "failed") toast("Couldn't turn on reminders");
    }
  }

  if (mode === "install") {
    return (
      <Link href="/docs/home-screen" className={`${className} flex min-h-12 items-center justify-between gap-3 active:opacity-60`}>
        <span>Reminders: add Gatsby to your Home Screen first</span>
        <ChevronRight size={16} aria-hidden className="shrink-0 text-ink-3" />
      </Link>
    );
  }
  if (mode === "blocked" || state === "blocked") {
    return (
      <div className={`${className} flex min-h-12 items-center justify-between gap-4`}>
        <div>
          <div>Remind me before my shifts</div>
          <div className="text-ink-3">{unblockSteps(navigator.userAgent)}</div>
        </div>
        <span inert className="opacity-40">
          <Switch checked={false} onChange={() => {}} label="Remind me before my shifts" />
        </span>
      </div>
    );
  }
  if (mode !== "ready" || state === "unsupported") return fallback;
  if (state === "checking") return null;
  return (
    <div className={`${className} flex min-h-12 items-center justify-between gap-4`}>
      <div>
        <div>Remind me before my shifts</div>
        <div className="text-ink-3">A notification the day before and 2 hours before.</div>
      </div>
      <Switch checked={state === "on"} onChange={change} label="Remind me before my shifts" />
    </div>
  );
}
