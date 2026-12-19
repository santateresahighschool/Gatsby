"use client";

import { lazy, Suspense, type ComponentType, type ReactNode } from "react";
import { createIntentPreloader } from "./intent-preload";

let intent: ReturnType<typeof createIntentPreloader> | undefined;

// A component whose code loads the first time it renders. The preload runs once the browser is idle after the page
// is up, so the heavy part (a dialog library, the command menu) leaves the first load without making its first open wait.
// The first touch or key press starts it sooner, and a tap that still beats the chunk shows the fallback instead of nothing (it gets the props, so a sheet closed before its code lands shows nothing).
export function lazyIdle<P extends object>(load: () => Promise<{ default: ComponentType<P> }>, fallback: (props: P) => ReactNode = () => null) {
  let started: ReturnType<typeof load> | undefined;
  const once = () => (started ??= load());
  if (typeof window !== "undefined") {
    intent ??= createIntentPreloader(window);
    const go = () => void once();
    intent.add(go);
    const idle = () => {
      intent?.remove(go);
      go();
    };
    if ("requestIdleCallback" in window) requestIdleCallback(idle, { timeout: 4000 });
    else setTimeout(idle, 1500);
  }
  const Inner = lazy(once);
  return function Lazy(props: P) {
    return (
      <Suspense fallback={fallback(props)}>
        <Inner {...(props as P & React.JSX.IntrinsicAttributes)} />
      </Suspense>
    );
  };
}
