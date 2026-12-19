"use client";

import { useEffect } from "react";

// iOS keeps the layout viewport put when the keyboard opens and only shrinks the visual one, so a bottom sheet pinned to bottom-0 ends up behind the keys.
// While a sheet is open this publishes --kb (how much of the layout viewport the keyboard covers) and --vvh (the height still visible) for the sheet to sit above it.
let openSheets = 0;

export function useKeyboardInset(open: boolean) {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!open || !vv) return;
    const root = document.documentElement.style;
    openSheets++;
    const sync = () => {
      root.setProperty("--kb", `${Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop))}px`);
      root.setProperty("--vvh", `${Math.round(vv.height)}px`);
    };
    sync();
    vv.addEventListener("resize", sync);
    vv.addEventListener("scroll", sync);
    return () => {
      vv.removeEventListener("resize", sync);
      vv.removeEventListener("scroll", sync);
      if (--openSheets > 0) return;
      root.removeProperty("--kb");
      root.removeProperty("--vvh");
    };
  }, [open]);
}

// A phone or tablet in hand has no hardware keyboard: skip autofocus so the whole form shows before the keys cover half of it.
export const touchFirst = () => typeof window !== "undefined" && matchMedia("(pointer: coarse) and (max-width: 899px)").matches;
