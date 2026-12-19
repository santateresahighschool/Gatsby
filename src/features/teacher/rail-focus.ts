"use client";

import { useSyncExternalStore } from "react";

// The row a teacher is on (J and K, or a click) in whatever list is open, as its id. The right rail reads it to show what that row is.
// It is chrome, not data, so it lives outside the entity cache (AGENTS.md rule 24).
let focus: string | null = null;
const listeners = new Set<() => void>();

export function setRailFocus(id: string | null) {
  if (focus === id) return;
  focus = id;
  listeners.forEach((l) => l());
}

export function useRailFocus() {
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => void listeners.delete(l)),
    () => focus,
    () => null,
  );
}
