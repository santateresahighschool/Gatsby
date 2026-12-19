// Loaders waiting for the browser to go idle. The first touch, click or key anywhere on the page means someone is about to use the app, so every waiting loader starts then instead of at the idle timeout.
type Target = { addEventListener(type: string, fn: () => void, opts?: AddEventListenerOptions): void; removeEventListener(type: string, fn: () => void, opts?: AddEventListenerOptions): void };

export const intentEvents = ["pointerdown", "touchstart", "keydown"] as const;

export function createIntentPreloader(target: Target) {
  const waiting = new Set<() => void>();
  let armed = false;
  const opts = { capture: true, passive: true } as const;
  const flush = () => {
    for (const t of intentEvents) target.removeEventListener(t, flush, opts);
    armed = false;
    const run = [...waiting];
    waiting.clear();
    for (const go of run) go();
  };
  return {
    // Runs go on the first intent, or never if it was already run (done) by the idle path.
    add(go: () => void) {
      waiting.add(go);
      if (armed) return;
      armed = true;
      for (const t of intentEvents) target.addEventListener(t, flush, opts);
    },
    remove(go: () => void) {
      waiting.delete(go);
    },
    flush,
    size: () => waiting.size,
  };
}
