"use client";

import { lazy, Suspense, type ComponentType } from "react";

// A component whose code loads the first time it renders. The preload runs once the browser is idle after the page
// is up, so the heavy part (a dialog library, the command menu) leaves the first load without making its first open wait.
export function lazyIdle<P extends object>(load: () => Promise<{ default: ComponentType<P> }>) {
  if (typeof window !== "undefined") {
    const go = () => void load();
    if ("requestIdleCallback" in window) requestIdleCallback(go, { timeout: 4000 });
    else setTimeout(go, 1500);
  }
  const Inner = lazy(load);
  return function Lazy(props: P) {
    return (
      <Suspense fallback={null}>
        <Inner {...(props as P & React.JSX.IntrinsicAttributes)} />
      </Suspense>
    );
  };
}
