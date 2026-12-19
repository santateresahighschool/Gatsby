"use client";

import { useSyncExternalStore } from "react";

// A tiny per-device memory (localStorage, with a plain map behind it when storage is blocked). The server and the first paint see the
// fallback, then the phone's last choice takes over.
const memory = new Map<string, string>();
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
function read(key: string) {
  try {
    return localStorage.getItem(key) ?? memory.get(key) ?? null;
  } catch {
    return memory.get(key) ?? null;
  }
}

export function useDeviceChoice<T extends string>(key: string, fallback: T, allowed: readonly T[]) {
  const raw = useSyncExternalStore(subscribe, () => read(key), () => null);
  const value = (raw && (allowed as readonly string[]).includes(raw) ? raw : fallback) as T;
  const set = (v: T) => {
    memory.set(key, v);
    try {
      localStorage.setItem(key, v);
    } catch {}
    listeners.forEach((l) => l());
  };
  return [value, set] as const;
}

// A light buzz on Android; iPhones ignore it.
export const buzz = () => {
  try {
    navigator.vibrate?.(12);
  } catch {}
};

// True inside the app saved to the Home Screen. iOS sets navigator.standalone; everything else answers the media query.
export const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
