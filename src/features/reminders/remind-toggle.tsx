"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Switch } from "@/ui/switch";
import { toast } from "@/ui/toast";

const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

function keyBytes(b64: string) {
  const raw = atob(b64.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(b64.length / 4) * 4, "="));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

const supported = () => !!KEY && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

// Hidden where the browser cannot do web push (for example iPhone Safari before the app is added to the Home Screen).
export function RemindToggle({ className = "mt-9", fallback = null }: { className?: string; fallback?: React.ReactNode } = {}) {
  const can = useSyncExternalStore(() => () => {}, supported, () => false);
  const [state, setState] = useState<"checking" | "off" | "on" | "unsupported">("checking");

  useEffect(() => {
    if (!can) return;
    navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => setState(sub && Notification.permission === "granted" ? "on" : "off"))
      .catch(() => setState("unsupported"));
  }, [can]);

  async function change(on: boolean) {
    setState(on ? "on" : "off");
    try {
      const reg = await navigator.serviceWorker.ready;
      if (!on) {
        const sub = await reg.pushManager.getSubscription();
        if (sub) {
          await fetch("/api/reminders/subscribe", {
            method: "DELETE",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ endpoint: sub.endpoint }),
          });
          await sub.unsubscribe();
        }
        return;
      }
      if ((await Notification.requestPermission()) !== "granted") throw new Error("denied");
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(KEY!) });
      const res = await fetch("/api/reminders/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(sub.toJSON()),
      });
      if (!res.ok) {
        await sub.unsubscribe();
        throw new Error("save");
      }
    } catch (e) {
      setState("off");
      if (on) toast(e instanceof Error && e.message === "denied" ? "Allow notifications in your settings" : "Couldn't turn on reminders");
    }
  }

  if (!can || state === "unsupported") return fallback;
  if (state === "checking") return null;
  return (
    <div className={`${className} flex min-h-12 items-center justify-between`}>
      <span>Remind me</span>
      <Switch checked={state === "on"} onChange={change} label="Remind me" />
    </div>
  );
}
