"use client";

import { usePathname, useRouter } from "next/navigation";
import { RotateCw } from "lucide-react";
import { useCallback, useEffect, useRef, useTransition } from "react";
import { toast } from "@/ui/toast";
import { restoreScroll } from "./restore-scroll";

const key = (path: string) => `gatsby.scroll:${path}`;
const PULL_AT = 56;

// The student frame scrolls inside <main>, so the browser neither restores scroll on Back nor offers pull-to-refresh there. This does both,
// and gives the active tab a tap that goes to the top and then refreshes.
export function useMainScroll(ref: React.RefObject<HTMLElement | null>) {
  const router = useRouter();
  const path = usePathname();
  const [busy, start] = useTransition();
  const pathRef = useRef(path);
  const leaving = useRef(false);
  const back = useRef(false);
  const dot = useRef<HTMLDivElement>(null);
  // A refresh with no network would swap the app for the offline page, so it stays put and says why, like a tap on a link (shell.tsx).
  const refresh = useCallback(() => (navigator.onLine ? start(() => router.refresh()) : toast.info("You're offline")), [router]);

  // Back and forward return to the old place; a tab tap or a link starts at the top as before. Next may commit the page before or after
  // the popstate event reaches us, so both orders are handled: `commit` remembers the last page change for the early case, `back` flags the late one.
  const commit = useRef({ path, at: 0, saved: 0 });
  const stop = useRef<() => void>(undefined);
  const restoreTo = useCallback(
    (top: number) => {
      const el = ref.current;
      stop.current?.();
      if (!el || !top) return;
      const end = restoreScroll(el, top, requestAnimationFrame, cancelAnimationFrame);
      el.addEventListener("touchstart", end, { once: true, passive: true });
      el.addEventListener("wheel", end, { once: true, passive: true });
      stop.current = () => {
        end();
        el.removeEventListener("touchstart", end);
        el.removeEventListener("wheel", end);
      };
    },
    [ref],
  );

  // Remember where each page was left. The place is written just before leaving, since the next page's skeleton squeezes the scroller to the top.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let f = 0;
    const save = () => {
      if (!leaving.current) sessionStorage.setItem(key(pathRef.current), String(Math.round(el.scrollTop)));
    };
    const onScroll = () => {
      cancelAnimationFrame(f);
      f = requestAnimationFrame(save);
    };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.("a[href]") as HTMLAnchorElement | null;
      if (!navigator.onLine || !a || (a.target && a.target !== "_self") || a.origin !== location.origin || a.pathname === pathRef.current) return;
      save();
      leaving.current = true;
    };
    const onPop = () => {
      const c = commit.current;
      if (location.pathname === c.path && performance.now() - c.at < 100) return restoreTo(c.saved);
      if (location.pathname === pathRef.current) return; // a sheet closing, not a page change
      save();
      leaving.current = true;
      back.current = true;
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", onPop);
    return () => {
      cancelAnimationFrame(f);
      el.removeEventListener("scroll", onScroll);
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", onPop);
    };
  }, [ref, restoreTo]);

  useEffect(() => {
    pathRef.current = path;
    leaving.current = false;
    const saved = Number(sessionStorage.getItem(key(path))) || 0;
    commit.current = { path, at: performance.now(), saved };
    if (back.current) {
      back.current = false;
      restoreTo(saved);
    } else stop.current?.();
  }, [path, restoreTo]);

  // Pull down from the top to refresh. Standalone mode has no reload button and the scroller blocks the browser's own pull.
  useEffect(() => {
    const el = ref.current;
    const d = dot.current;
    if (!el || !d) return;
    let x0 = 0;
    let y0 = 0;
    let pull = 0;
    let on = false;
    const show = (p: number) => {
      d.style.transition = "none";
      d.style.translate = `0 ${p - 48}px`;
      d.style.rotate = `${p * 4}deg`;
      d.style.opacity = String(Math.min(1, p / PULL_AT));
    };
    const rest = () => {
      d.style.transition = "";
      d.style.translate = "";
      d.style.rotate = "";
      d.style.opacity = "";
    };
    const down = (e: TouchEvent) => {
      on = e.touches.length === 1 && el.scrollTop <= 0 && matchMedia("(max-width: 899px)").matches;
      pull = 0;
      x0 = e.touches[0].clientX;
      y0 = e.touches[0].clientY;
    };
    const move = (e: TouchEvent) => {
      if (!on) return;
      const dy = e.touches[0].clientY - y0;
      if (dy <= 0 || Math.abs(e.touches[0].clientX - x0) > dy) {
        if (pull) rest();
        pull = 0;
        if (dy <= 0) on = false;
        return;
      }
      pull = Math.min(dy * 0.5, 72);
      show(pull);
    };
    const up = () => {
      const go = on && pull >= PULL_AT;
      on = false;
      pull = 0;
      rest();
      if (go) refresh();
    };
    el.addEventListener("touchstart", down, { passive: true });
    el.addEventListener("touchmove", move, { passive: true });
    el.addEventListener("touchend", up, { passive: true });
    el.addEventListener("touchcancel", up, { passive: true });
    return () => {
      el.removeEventListener("touchstart", down);
      el.removeEventListener("touchmove", move);
      el.removeEventListener("touchend", up);
      el.removeEventListener("touchcancel", up);
    };
  }, [ref, refresh]);

  // Tapping the tab you are on: first to the top, then, from the top, fetch again.
  const onActiveTab = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    if (el.scrollTop > 4) el.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    else refresh();
  }, [ref, refresh]);

  const indicator = (
    <>
      <div
        ref={dot}
        aria-hidden
        data-busy={busy}
        className="pointer-events-none fixed top-[calc(env(safe-area-inset-top)+8px)] left-1/2 z-10 -ml-4 grid size-8 -translate-y-12 place-items-center rounded-full bg-bg text-ink-3 opacity-0 shadow-[0_2px_12px_oklch(0_0_0/0.12)] transition-[translate,opacity] duration-200 data-[busy=true]:translate-y-0 data-[busy=true]:opacity-100 min-[900px]:hidden"
      >
        <RotateCw size={16} strokeWidth={2} className={busy ? "animate-spin" : undefined} />
      </div>
      <span role="status" className="sr-only">
        {busy ? "Refreshing" : ""}
      </span>
    </>
  );
  return { onActiveTab, indicator };
}
