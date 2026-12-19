"use client";

import { useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/cn";
import { StepArt } from "./home-screen-art";
import { detect } from "./platform";
import type { Doc, Platform } from "./types";

type Section = Doc["sections"][number];

const noop = () => () => {};
// Read on the client only; the server and first paint show the first tab, iPhone Safari.
const read = () => detect(navigator.userAgent, navigator.maxTouchPoints);

// The device sections as tabs (plain text only, so no links in their strings), each a numbered run of drawn steps, opening on the visitor's own device.
export function PlatformTabs({ sections }: { sections: Section[] }) {
  const device = useSyncExternalStore(noop, read, () => null);
  const [picked, setPicked] = useState<Platform | null>(null);
  const on = picked ?? (sections.some((s) => s.platform === device) ? device : sections[0].platform);
  const s = sections.find((x) => x.platform === on) ?? sections[0];
  const step = (e: React.KeyboardEvent, i: number) => {
    const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: sections.length - 1 }[e.key] ?? null;
    if (to === null) return;
    e.preventDefault();
    const n = (to + sections.length) % sections.length;
    setPicked(sections[n].platform!);
    (e.currentTarget.parentElement?.children[n] as HTMLElement | undefined)?.focus();
  };
  return (
    <section className="flex flex-col gap-8">
      <div role="tablist" aria-label="Your phone" className="flex gap-1 overflow-x-auto rounded-full bg-panel p-1 [scrollbar-width:none] sm:self-start">
        {sections.map((x, i) => (
          <button
            key={x.platform}
            type="button"
            role="tab"
            id={`tab-${x.platform}`}
            aria-selected={x === s}
            aria-controls="platform-steps"
            tabIndex={x === s ? 0 : -1}
            onClick={() => setPicked(x.platform!)}
            onKeyDown={(e) => step(e, i)}
            className={cn(
              "h-11 min-w-0 flex-1 rounded-full px-2 text-[13px] font-medium whitespace-nowrap transition-colors duration-150 sm:h-9 sm:flex-none sm:px-4 sm:text-[15px]",
              x === s ? "bg-bg text-ink shadow-sm" : "text-ink-2 hover:text-ink",
            )}
          >
            {x.heading}
          </button>
        ))}
      </div>
      <div id="platform-steps" role="tabpanel" tabIndex={0} aria-labelledby={`tab-${s.platform}`} className="flex flex-col gap-8">
        <ol className="grid gap-x-8 gap-y-12 sm:grid-cols-2">
          {s.steps?.map((t, i) => (
            <li key={`${s.platform}-${i}`} className="flex flex-col gap-4">
              {s.art?.[i] && <StepArt art={s.art[i]} />}
              <p className="flex gap-3 text-[17px] leading-[1.6] text-ink">
                <span className="num grid size-6 shrink-0 place-items-center rounded-full bg-wash text-[13px] font-medium text-accent">{i + 1}</span>
                <span>{t}</span>
              </p>
            </li>
          ))}
        </ol>
        {s.body.map((p, i) => (
          <p key={i} className="text-[17px] leading-[1.8] text-ink-2">
            {p}
          </p>
        ))}
      </div>
    </section>
  );
}
