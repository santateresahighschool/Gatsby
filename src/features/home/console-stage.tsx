"use client";

// The console frame under the hero. It mounts the live preview only once it is near the screen; the tilt and growth on scroll are pure CSS (console-stage.module.css, ADR 0051).
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import s from "./console-stage.module.css";

const ConsoleDemo = dynamic(() => import("./console-demo").then((m) => m.ConsoleDemo), { ssr: false });

export function ConsoleStage() {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setNear(true), io.disconnect()), { rootMargin: "300px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div className={s.scene}>
      <a href="#partners" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-20 focus:rounded-full focus:bg-ink focus:px-4 focus:py-3 focus:text-bg">
        Skip demo
      </a>
      <div ref={box} className={s.frame} role="group" aria-label="The Gatsby console, open for clicking through">
        <div className={`${s.screen} overflow-hidden rounded-[10px] border border-line bg-bg`}>{near && <ConsoleDemo />}</div>
      </div>
    </div>
  );
}
