"use client";

import { useCallback } from "react";
import { useSearchParams } from "next/navigation";

// URL-backed view state that switches instantly: no server round trip, shareable, survives refresh.
export function useQueryState(key: string, fallback: string) {
  const params = useSearchParams();
  const value = params.get(key) ?? fallback;
  const set = useCallback(
    (next: string | null) => {
      const p = new URLSearchParams(window.location.search);
      if (next === null || next === fallback) p.delete(key);
      else p.set(key, next);
      const qs = p.toString();
      window.history.replaceState(null, "", window.location.pathname + (qs ? `?${qs}` : ""));
    },
    [key, fallback],
  );
  return [value, set] as const;
}
