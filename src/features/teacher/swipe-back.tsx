"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { layerOpen } from "./use-hotkeys";
import { useBack } from "./nav";

const EDGE = 20;
const COMMIT = 0.35;
const FLICK = 0.5; // px per ms

// The installed app has no browser back gesture, so an edge swipe drags the view away like iOS does. In Safari the browser's own gesture runs instead.
function installed() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function blocked(el: EventTarget | null) {
  for (let n = el instanceof Element ? el : null; n && n !== document.body; n = n.parentElement) {
    if (n.hasAttribute("data-no-swipe")) return true;
    const ox = getComputedStyle(n).overflowX;
    if ((ox === "auto" || ox === "scroll") && n.scrollWidth > n.clientWidth) return true;
  }
  return false;
}

function rest(el: HTMLElement | null) {
  if (!el) return;
  el.style.transition = "";
  el.style.transform = "";
}

export function SwipeBack({ target }: { target: React.RefObject<HTMLElement | null> }) {
  const { target: back, back: go } = useBack();
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const live = useRef({ can: false, go });
  useEffect(() => {
    live.current = { can: !!back, go };
  });

  // The new view replaces the slid-out one in place; put the panel back without animating.
  useEffect(() => {
    rest(target.current);
  }, [pathname, search, target]);

  useEffect(() => {
    let g: { x: number; y: number; dx: number; t: number; v: number; drag: boolean } | null = null;
    const reduce = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const el = () => target.current;
    const settle = (to: string, ms: number, then?: () => void) => {
      const m = el();
      if (!m) return then?.();
      m.style.transition = `transform ${ms}ms var(--ease)`;
      m.style.transform = to;
      window.setTimeout(() => {
        if (to === "") m.style.transition = "";
        then?.();
      }, ms);
    };

    const start = (e: TouchEvent) => {
      g = null;
      if (e.touches.length !== 1 || !live.current.can || !installed() || layerOpen()) return;
      const p = e.touches[0];
      if (p.clientX > EDGE || blocked(e.target)) return;
      g = { x: p.clientX, y: p.clientY, dx: 0, t: e.timeStamp, v: 0, drag: false };
    };
    const move = (e: TouchEvent) => {
      if (!g) return;
      const p = e.touches[0];
      const dx = p.clientX - g.x;
      const dy = p.clientY - g.y;
      if (!g.drag) {
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) return void (g = null);
        if (dx < 10) return;
        g.drag = true;
      }
      e.preventDefault();
      const dt = Math.max(1, e.timeStamp - g.t);
      g.v = (dx - g.dx) / dt;
      g.dx = dx;
      g.t = e.timeStamp;
      const m = el();
      if (m && !reduce()) {
        m.style.transition = "none";
        m.style.transform = `translateX(${Math.max(0, dx)}px)`;
      }
    };
    const end = () => {
      const s = g;
      g = null;
      if (!s?.drag) return;
      const w = window.innerWidth;
      if (s.dx > w * COMMIT || (s.v > FLICK && s.dx > 0)) {
        if (reduce()) return void live.current.go();
        // If the next view is slow to arrive, slide back rather than leave an empty panel.
        settle(`translateX(${w}px)`, 180, () => {
          live.current.go();
          window.setTimeout(() => {
            if (el()?.style.transform) settle("", 160);
          }, 1200);
        });
      } else if (!reduce()) settle("", 160);
    };
    const cancel = () => {
      if (g?.drag && !reduce()) settle("", 160);
      g = null;
    };

    document.addEventListener("touchstart", start, { passive: true });
    document.addEventListener("touchmove", move, { passive: false });
    document.addEventListener("touchend", end);
    document.addEventListener("touchcancel", cancel);
    return () => {
      document.removeEventListener("touchstart", start);
      document.removeEventListener("touchmove", move);
      document.removeEventListener("touchend", end);
      document.removeEventListener("touchcancel", cancel);
    };
  }, [target]);

  return null;
}
