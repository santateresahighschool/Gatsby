// What the student app does when the network goes away. A hard navigation or a refresh with no network
// replaces the whole app with the browser's offline page, so both wait until the phone is back online.

export const AWAY = 60_000;

// An anchor that would navigate inside the app to a different page. Hash links, downloads and other sites are left alone.
export function leavesPage(a: { href: string; download?: boolean }, here: string): boolean {
  if (a.download) return false;
  try {
    const to = new URL(a.href, here);
    const from = new URL(here);
    return to.origin === from.origin && to.pathname + to.search !== from.pathname + from.search;
  } catch {
    return false;
  }
}

// Coming back to the app: fetch fresh data only after a minute away, and only when there is a network to fetch it over.
export function onReturn({ leftAt, now, online }: { leftAt: number; now: number; online: boolean }): "refresh" | "wait" | "none" {
  if (!leftAt || now - leftAt <= AWAY) return "none";
  return online ? "refresh" : "wait";
}
