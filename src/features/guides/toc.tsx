"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";

// The sticky table of contents in the left gutter: gray titles on a thin rule, the section being read in ink.
export function Toc({ items }: { items: { id: string; text: string }[] }) {
  const [active, setActive] = useState("");
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: "0px 0px -70% 0px" },
    );
    items.forEach((i) => {
      const el = document.getElementById(i.id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, [items]);
  return (
    <nav aria-label="On this page" className="sticky top-24 hidden w-[200px] flex-col text-[13px] xl:flex">
      {items.map((i) => (
        <a
          key={i.id}
          aria-current={active === i.id ? "location" : undefined}
          href={`#${i.id}`}
          className={cn("border-l-2 py-1 pl-3 leading-[18px]", active === i.id ? "border-ink text-ink" : "border-line text-ink-2 hover:text-ink")}
        >
          {i.text}
        </a>
      ))}
    </nav>
  );
}
