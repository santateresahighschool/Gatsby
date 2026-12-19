// A student write that always comes back with an answer: a lost connection, a rejected request or no reply within
// 8 seconds becomes a failure the screen already knows how to show, never an exception that blanks the page.
// The request id on each write keeps a late answer harmless.
import type { Reason } from "./errors";

export const LIMIT = 8000;
export type Failed = { ok: false; reason: Reason };

export async function attempt<T extends { ok: boolean }>(run: () => Promise<T>, opts: { online?: () => boolean; ms?: number } = {}): Promise<T | Failed> {
  const online = opts.online ?? (() => navigator.onLine);
  if (!online()) return { ok: false, reason: "offline" };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<Failed>((r) => {
    timer = setTimeout(() => r({ ok: false, reason: "offline" }), opts.ms ?? LIMIT);
  });
  try {
    return await Promise.race([run(), late]);
  } catch {
    return { ok: false, reason: online() ? "error" : "offline" };
  } finally {
    clearTimeout(timer);
  }
}

// Fresh server truth after a write that did not answer, the moment the network returns. While it is still up
// nothing is fetched: a refresh over a failing connection would replace the app with the browser's offline page.
export function onNextOnline(run: () => void) {
  if (!navigator.onLine) window.addEventListener("online", run, { once: true });
}
