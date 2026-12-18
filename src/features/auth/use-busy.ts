"use client";

import { useEffect, useRef, useState } from "react";

// True 200ms after `pending` starts and for at least 400ms once shown, so quick requests never flash a loader.
export function useBusy(pending: boolean) {
  const [busy, setBusy] = useState(false);
  const since = useRef(0);
  useEffect(() => {
    if (pending) {
      const t = setTimeout(() => {
        since.current = Date.now();
        setBusy(true);
      }, 200);
      return () => clearTimeout(t);
    }
    const left = Math.max(0, 400 - (Date.now() - since.current));
    const t = setTimeout(() => setBusy(false), left);
    return () => clearTimeout(t);
  }, [pending]);
  return busy;
}
