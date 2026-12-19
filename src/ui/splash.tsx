"use client";

import { useEffect, useRef, useState } from "react";
import { MarkLoader } from "./mark-loader";

// The first screen of a visit: the two pieces of the mark close into the S once, then the whole overlay fades into the app.
// It paints with the first byte while the app's data streams in underneath, and lifts the moment the app below has
// hydrated, after a short floor so the mark is seen whole rather than flashed (a ready screen never waits on the
// animation). Once per tab (sessionStorage): the inline script hides it before first paint on every later load.
const KEY = "gatsby.splash";
const FLOOR = 300; // the mark closes in about 300ms under .mark-once (globals.css); it never holds longer than the app needs
const SEEN = `window.__splashAt=performance.now();try{sessionStorage.getItem("${KEY}")&&document.documentElement.setAttribute("data-splashed","")}catch(e){}`;

declare global {
  interface Window {
    __gatsbyReady?: boolean;
    __splashAt?: number;
  }
}

export function Splash() {
  const [gone, setGone] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const html = document.documentElement;
    if (html.hasAttribute("data-splashed")) return; // already seen this visit: CSS keeps it display:none
    try {
      sessionStorage.setItem(KEY, "1");
    } catch {}
    let built = false;
    const leave = () => {
      if (!built || !window.__gatsbyReady || !ref.current) return;
      html.setAttribute("data-splashed", "");
      ref.current.classList.add("splash-out");
      setTimeout(() => setGone(true), 320);
    };
    // Timed from when the overlay first painted (the inline script ran), so a slow script load spends the
    // animation instead of adding to it; a splash mounted by a client navigation starts its clock now.
    const since = performance.now() - (window.__splashAt ?? performance.now());
    const t = setTimeout(() => ((built = true), leave()), Math.max(0, FLOOR - since));
    const safety = setTimeout(() => ((window.__gatsbyReady = true), leave()), 6000);
    window.addEventListener("gatsby:ready", leave);
    return () => {
      clearTimeout(t);
      clearTimeout(safety);
      window.removeEventListener("gatsby:ready", leave);
    };
  }, []);

  if (gone) return null;
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: SEEN }} />
      <div ref={ref} aria-hidden className="splash fixed inset-0 z-50 grid place-items-center bg-bg">
        <MarkLoader size={44} label="Gatsby" className="mark-once" />
      </div>
    </>
  );
}

// Rendered inside the streamed app: says the real screen has hydrated, so the splash can lift.
export function SplashReady() {
  useEffect(() => {
    window.__gatsbyReady = true;
    window.dispatchEvent(new Event("gatsby:ready"));
  }, []);
  return null;
}
