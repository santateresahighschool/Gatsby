const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

// What the reminders row shows on this device. "install" is an iPhone in Safari, where web push only works from the Home Screen app.
export type RemindMode = "hidden" | "install" | "blocked" | "ready";

export type Device = { key: boolean; worker: boolean; push: boolean; notify: boolean; permission: string; ua: string; standalone: boolean };

export const isIphone = (ua: string) => /iPhone|iPod/.test(ua);

export function remindMode(d: Device): RemindMode {
  if (!d.key) return "hidden";
  if (isIphone(d.ua) && !d.standalone && !d.push) return "install";
  if (!d.worker || !d.push || !d.notify) return "hidden";
  return d.permission === "denied" ? "blocked" : "ready";
}

// Whether this phone should be offered reminders now: push works, the browser has not been asked yet, and we have not offered before.
export const shouldOffer = (mode: string, permission: string, asked: boolean) => mode === "ready" && permission === "default" && !asked;

// Where a student turns notifications back on after blocking them.
export const unblockSteps = (ua: string) =>
  isIphone(ua) ? "Blocked. Open Settings > Notifications > Gatsby." : "Blocked. Tap the lock icon by the web address, then Permissions.";

export function readMode(): RemindMode {
  if (typeof window === "undefined") return "hidden";
  return remindMode({
    key: !!KEY,
    worker: "serviceWorker" in navigator,
    push: "PushManager" in window,
    notify: "Notification" in window,
    permission: "Notification" in window ? Notification.permission : "default",
    ua: navigator.userAgent,
    standalone: window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true,
  });
}

export function keyBytes(b64: string) {
  const raw = atob(b64.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(b64.length / 4) * 4, "="));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

// Asks for permission (call this from a tap), then saves this phone for reminders. "later" means the prompt was closed without an answer.
export async function enableReminders(): Promise<"on" | "denied" | "later" | "failed"> {
  try {
    const reg = await navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready);
    const answer = await Notification.requestPermission();
    if (answer !== "granted") return answer === "denied" ? "denied" : "later";
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(KEY!) });
    const res = await fetch("/api/reminders/subscribe", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(sub.toJSON()),
    });
    if (res.ok) return "on";
    await sub.unsubscribe();
  } catch {
    // Any failed step (worker, subscribe, network) reads the same to the student: reminders did not turn on.
  }
  return "failed";
}

// A shared phone keeps its push subscription when students swap. Saving it again moves it to whoever is signed in, so the last student's shifts stop arriving.
export async function claimSubscription(sub: { toJSON(): unknown }) {
  try {
    await fetch("/api/reminders/subscribe", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(sub.toJSON()),
    });
  } catch {
    // Offline; the next visit tries again.
  }
}

export async function disableReminders() {
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  if (!sub) return;
  await fetch("/api/reminders/subscribe", {
    method: "DELETE",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ endpoint: sub.endpoint }),
  });
  await sub.unsubscribe();
}
