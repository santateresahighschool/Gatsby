"use client";

import { useEffect, useState } from "react";
import { setRailFocus } from "./rail-focus";

// J and K move one current row; the row scrolls into view without animating.
export function useListNav(ids: string[]) {
  const [picked, setCurrent] = useState<string | null>(null);
  const idx = picked ? ids.indexOf(picked) : -1;
  const current = idx < 0 ? null : picked;

  const move = (d: 1 | -1) => {
    if (!ids.length) return;
    const i = idx < 0 ? (d > 0 ? 0 : ids.length - 1) : Math.min(ids.length - 1, Math.max(0, idx + d));
    setCurrent(ids[i]);
  };

  useEffect(() => {
    if (current) document.querySelector(`[data-row="${CSS.escape(current)}"]`)?.scrollIntoView({ block: "nearest" });
  }, [current]);

  useEffect(() => {
    setRailFocus(current);
    return () => setRailFocus(null);
  }, [current]);

  return { current, setCurrent, move };
}
