"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Minus, Play, X } from "lucide-react";
import { useDeviceChoice } from "@/lib/device";
import { cn } from "@/lib/cn";
import { clipFor, type ClipView } from "./clips";

// The corner shows one clip at a time. Whatever is on screen claims a clip (the tour step, the setup step to do now), and the
// highest-priority claim wins, so the tour's clip replaces the checklist's while the tour runs.
const claims = new Map<string, { owner: string; clip: string; rank: number }>();
const listeners = new Set<() => void>();
let current: string | null = null;
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));

function publish() {
  let best: { owner: string; clip: string; rank: number } | null = null;
  for (const c of claims.values()) if (!best || c.rank > best.rank) best = c;
  const next = best ? `${best.owner}|${best.clip}` : null;
  if (next === current) return;
  current = next;
  listeners.forEach((l) => l());
}

export function useClipClaim(owner: string, rank: number, clip: string | null | undefined) {
  useEffect(() => {
    if (clip) claims.set(owner, { owner, clip, rank });
    else claims.delete(owner);
    publish();
    return () => {
      claims.delete(owner);
      publish();
    };
  }, [owner, rank, clip]);
}

type Mode = "open" | "min" | "closed";
const MODES = ["open", "min", "closed"] as const;
const round = "inline-flex size-7 items-center justify-center rounded-full bg-ink/70 text-bg hover:bg-ink max-[899px]:size-9";

// The video itself, also usable inline on a /guides page: muted, looping, with the browser's own controls (play, sound,
// captions when the clip has a .vtt). A file that will not load removes itself.
export function ClipVideo({ clip, className }: { clip: ClipView; className?: string }) {
  const [broken, setBroken] = useState(false);
  if (broken) return null;
  return (
    <div className={cn("relative overflow-hidden rounded-sheet bg-ink", className)}>
      <video autoPlay muted loop playsInline controls preload="metadata" aria-label={clip.title} className="aspect-video w-full object-cover">
        <source src={clip.src} type={clip.type} onError={() => setBroken(true)} />
        {clip.captions && <track kind="captions" src={clip.captions} srcLang="en" label="English" default />}
      </video>
    </div>
  );
}

// Mounted once in the console shell. Close and minimize are remembered per person and per clip, on this device.
export function ClipCorner({ personId }: { personId: string }) {
  const claim = useSyncExternalStore(subscribe, () => current, () => null);
  const [owner, key] = claim ? claim.split("|") : [null, null];
  const clip = clipFor(key);
  const [mode, setMode] = useDeviceChoice<Mode>(`gatsby.clip.${personId}.${key ?? ""}`, "open", MODES);
  if (!clip || mode === "closed") return null;
  // Bottom right on a desktop. On a phone it sits right, above the tab bar and its fade, except during the tour, whose card
  // sits down there, when it moves under the header.
  const place = cn(
    "fixed right-3 z-[55] enter-fade min-[900px]:right-4 min-[900px]:bottom-4",
    owner === "tour" ? "max-[899px]:top-16" : "max-[899px]:bottom-[calc(env(safe-area-inset-bottom)+104px)]",
  );
  if (mode === "min") {
    return (
      <div data-clip role="region" aria-label={`Clip: ${clip.title}`} className={cn(place, "flex items-center gap-1 rounded-full border border-line bg-bg py-1 pr-1 pl-4 shadow-[0_8px_24px_oklch(0_0_0/0.12)]")}>
        <span className="whitespace-nowrap pr-2 text-[13px] text-ink-2 max-[899px]:text-[15px]">{clip.title}</span>
        <button type="button" onClick={() => setMode("open")} aria-label="Show clip" className="inline-flex size-8 items-center justify-center rounded-full text-ink hover:bg-panel max-[899px]:size-11">
          <Play size={14} strokeWidth={1.75} />
        </button>
        <button type="button" onClick={() => setMode("closed")} aria-label="Close clip" className="inline-flex size-8 items-center justify-center rounded-full text-ink-2 hover:bg-panel max-[899px]:size-11">
          <X size={14} strokeWidth={1.75} />
        </button>
      </div>
    );
  }
  return (
    <div data-clip role="region" aria-label={`Clip: ${clip.title}`} className={cn(place, "w-[240px] shadow-[0_16px_48px_oklch(0_0_0/0.12)] max-[899px]:w-[176px]")}>
      <ClipVideo key={clip.key} clip={clip} />
      <div className="absolute top-1.5 right-1.5 flex gap-1">
        <button type="button" onClick={() => setMode("min")} aria-label="Minimize clip" className={round}>
          <Minus size={14} strokeWidth={1.75} />
        </button>
        <button type="button" onClick={() => setMode("closed")} aria-label="Close clip" className={round}>
          <X size={14} strokeWidth={1.75} />
        </button>
      </div>
    </div>
  );
}
