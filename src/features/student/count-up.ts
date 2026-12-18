"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

const KEY = "gatsby.hours.seen";
// The last total this phone showed, read once per page load so the animation does not chase its own writes.
let seen: string | null | undefined;
const lastSeen = () => {
  if (seen === undefined) {
    try {
      seen = localStorage.getItem(KEY);
    } catch {
      seen = null;
    }
  }
  return seen;
};
const remember = (n: number) => {
  seen = String(n);
  try {
    localStorage.setItem(KEY, seen);
  } catch {}
};
const none = () => () => {};

// The total rolls up from what this phone last showed to today's number over 700ms (ease-out). A first visit and reduced motion show it as is.
export function useCountUp(total: number) {
  const before = useSyncExternalStore(none, lastSeen, () => null);
  const from = before !== null && Number(before) < total ? Number(before) : total;
  const [p, setP] = useState(0);
  useEffect(() => {
    if (from === total || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      remember(total);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - t0) / 700);
      setP(1 - (1 - t) ** 3);
      if (t < 1) raf = requestAnimationFrame(tick);
      else remember(total);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      remember(total);
    };
  }, [from, total]);
  return from === total ? total : from + (total - from) * p;
}
