"use client";

import { useEffect, useRef } from "react";

// A phone's Back button should close the open sheet, not leave the page. Each open sheet pushes one history entry (same URL, a marker in its state);
// Back pops it and closes the top sheet, and a normal close takes its own entry back off. Entries are the only state, so nested sheets just stack.
type Win = { history: Pick<History, "pushState" | "back" | "state">; addEventListener: (t: "popstate", f: () => void) => void };
type Entry = { id: number; close: () => void };

export function createSheetHistory(win: Win) {
  const stack: Entry[] = [];
  let ignore = 0; // popstates we caused ourselves with back()
  let n = 0;
  let listening = false;
  const onPop = () => {
    if (ignore > 0) {
      ignore--;
      return;
    }
    const top = stack.pop();
    if (top) return top.close();
    // A sheet the app navigated away from left its entry behind; Back would land on it and seem to do nothing, so step over it.
    if (win.history.state?.gatsbySheet) {
      ignore++;
      win.history.back();
    }
  };
  return {
    open(close: () => void) {
      if (!listening) {
        listening = true;
        win.addEventListener("popstate", onPop);
      }
      const e = { id: ++n, close };
      stack.push(e);
      win.history.pushState({ ...win.history.state, gatsbySheet: e.id }, "");
      return () => {
        const i = stack.indexOf(e);
        if (i < 0) return; // Back already took it
        stack.splice(i, 1);
        // Only undo the entry when it is still the page we are on; if the sheet closed because the app navigated, leave history alone.
        if (win.history.state?.gatsbySheet === e.id) {
          ignore++;
          win.history.back();
        }
      };
    },
  };
}

let shared: ReturnType<typeof createSheetHistory> | undefined;

export function useSheetHistory(open: boolean, close: () => void) {
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });
  const release = useRef<(() => void) | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    if (!open) return;
    // Strict Mode and quick re-opens run cleanup then setup in one tick; the delay lets setup keep the entry instead of pushing a second one.
    clearTimeout(timer.current);
    if (!release.current) release.current = (shared ??= createSheetHistory(window)).open(() => closeRef.current());
    return () => {
      timer.current = setTimeout(() => {
        release.current?.();
        release.current = null;
      }, 0);
    };
  }, [open]);
}
