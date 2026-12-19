"use client";

import Link from "next/link";
import { useState } from "react";
import { cn } from "@/lib/cn";

export type NavGroup = { heading: string; items: { slug: string; title: string; text: string }[] };

// The docs sidebar: a search box over every page's words, then the pages by group. Below lg the list folds behind Pages.
export function DocsNav({ groups, current }: { groups: NavGroup[]; current?: string }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const needle = q.trim().toLowerCase();
  const shown = needle ? [{ heading: "Results", items: groups.flatMap((g) => g.items).filter((i) => i.text.includes(needle)) }] : groups;
  return (
    <nav aria-label="Docs" className="flex flex-col gap-3 lg:sticky lg:top-24 lg:max-h-[calc(100dvh-8rem)] lg:overflow-y-auto">
      <div className="flex gap-2">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search docs"
          aria-label="Search docs"
          className="h-11 min-w-0 flex-1 rounded-control border border-line bg-bg px-3 text-[16px] text-ink placeholder:text-ink-3 lg:h-9 lg:text-[15px]"
        />
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="hit h-11 shrink-0 rounded-control px-3 text-[15px] font-medium text-ink-2 hover:text-ink lg:hidden"
        >
          Pages
        </button>
      </div>
      <div className={cn("flex-col gap-6 pt-1", open || needle ? "flex" : "hidden", "lg:flex")}>
        {shown.map((g) => (
          <div key={g.heading} className="flex flex-col">
            <h2 className="pb-1 text-[12px] font-medium uppercase tracking-[0.08em] text-ink-2">{g.heading}</h2>
            {g.items.length === 0 && <p className="py-2 text-[15px] text-ink-2">No page mentions “{q.trim()}”.</p>}
            {g.items.map((i) => (
              <Link
                key={i.slug}
                href={`/docs/${i.slug}`}
                aria-current={i.slug === current ? "page" : undefined}
                className={cn("flex min-h-11 items-center border-l-2 pl-3 text-[15px] leading-5 lg:min-h-8", i.slug === current ? "border-ink font-medium text-ink" : "border-line text-ink-2 hover:text-ink")}
              >
                {i.title}
              </Link>
            ))}
          </div>
        ))}
      </div>
    </nav>
  );
}
