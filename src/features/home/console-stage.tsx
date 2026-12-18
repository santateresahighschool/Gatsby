"use client";

// The console frame under the hero. It mounts the live preview only once it is near the screen, and while the visitor scrolls it comes toward them: a tilt flattens and the frame grows by about 38% (ADR 0051). Reduced motion skips the scale and the tilt.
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
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.style.setProperty("--p", "1");
      return () => io.disconnect();
    }
    let raf = 0;
    const update = () => {
      raf = 0;
      const top = el.getBoundingClientRect().top;
      const p = Math.min(1, Math.max(0, (innerHeight - top) / (innerHeight * 0.8)));
      el.style.setProperty("--p", String(p));
    };
    const onScroll = () => {
      raf ||= requestAnimationFrame(update);
    };
    update();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => {
      io.disconnect();
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div className={s.scene}>
      <div ref={box} className={s.frame} role="group" aria-label="The Gatsby console, open for clicking through">
        <div className="h-[521px] overflow-hidden rounded-[10px] border border-line bg-bg md:h-[601px]">{near && <ConsoleDemo />}</div>
      </div>
    </div>
  );
}
