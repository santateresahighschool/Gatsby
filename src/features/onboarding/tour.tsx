"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/ui/button";
import { TOUR_STEPS, selectorFor, tourKey } from "./tour-steps";

type Box = { top: number; left: number; width: number; height: number };

const CARD = 288;
const GAP = 12;
const PAD = 4;

// localStorage can throw in private windows; the tour then simply shows once per visit.
function read(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Nothing to keep the flag in, so the tour may show again next visit, which is harmless.
  }
}

function findTarget(selector: string): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>(selector)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return null;
}

// Below a target in the lower half would run off the screen, so the card goes above it; a target in the rail gets the card beside it.
function place(box: Box | null, h: number): { top: number; left: number } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = Math.min(CARD, vw - 32);
  if (!box) return { top: Math.max(16, (vh - h) / 2), left: (vw - w) / 2 };
  const clampX = (x: number) => Math.min(Math.max(16, x), vw - w - 16);
  const clampY = (y: number) => Math.min(Math.max(16, y), vh - h - 16);
  if (box.top + box.height / 2 > vh / 2) return { top: clampY(box.top - h - GAP), left: clampX(box.left + box.width / 2 - w / 2) };
  if (box.left + box.width + GAP + w < vw / 2) return { top: clampY(box.top), left: box.left + box.width + GAP };
  return { top: clampY(box.top + box.height + GAP), left: clampX(box.left) };
}

// The first-run walk through the console: starts only from ?tour=1 and only until
// Skip or Done has been pressed once for this person; Esc closes it for this visit only.
export function Tour({ personId }: { personId: string }) {
  const key = tourKey(personId);
  const [i, setI] = useState<number | null>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [phone, setPhone] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const card = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("tour") !== "1") return;
    url.searchParams.delete("tour");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    if (read(key) === "done") return;
    // Not cancelled on cleanup: the param is already gone, so a Strict Mode re-run would never start the tour.
    requestAnimationFrame(() => setI(0));
  }, [key]);

  const finish = useCallback(() => {
    write(key, "done");
    setI(null);
  }, [key]);

  const step = i === null ? null : TOUR_STEPS[i];
  const measure = useCallback(() => {
    if (!step) return;
    const el = findTarget(selectorFor(step));
    const r = el?.getBoundingClientRect();
    setPhone(!!el && el.tagName === "BUTTON");
    setBox(r ? { top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 } : null);
  }, [step]);

  useEffect(() => {
    const id = requestAnimationFrame(measure);
    window.addEventListener("resize", measure);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("resize", measure);
    };
  }, [measure]);

  useLayoutEffect(() => {
    if (card.current) setPos(place(box, card.current.offsetHeight));
  }, [box, i, phone]);

  useEffect(() => {
    if (i !== null && pos) card.current?.querySelector<HTMLElement>("[data-next]")?.focus();
  }, [i, pos]);

  const advance = useCallback(() => {
    if (i === null) return;
    if (i + 1 >= TOUR_STEPS.length) finish();
    else setI(i + 1);
  }, [i, finish]);

  useEffect(() => {
    if (i === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.isComposing) return;
      const onButton = document.activeElement instanceof HTMLButtonElement;
      if (e.key === "Escape") setI(null);
      else if (e.key === "ArrowRight" || e.key === "ArrowDown" || (e.key === "Enter" && !onButton)) advance();
      else return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [i, advance, finish]);

  if (i === null || !step) return null;
  const last = i === TOUR_STEPS.length - 1;
  return (
    <>
      {box && (
        <div
          aria-hidden
          className="pointer-events-none fixed z-[60] rounded-control border-2 border-accent shadow-[0_0_0_9999px_oklch(0.2_0.01_285/0.18)]"
          style={{ top: box.top, left: box.left, width: box.width, height: box.height }}
        />
      )}
      <div
        key={i}
        ref={card}
        role="dialog"
        aria-label={`Tour, step ${i + 1} of ${TOUR_STEPS.length}`}
        aria-describedby="tour-line"
        className="enter-fade fixed z-[61] rounded-sheet border border-line bg-bg p-4 shadow-[0_16px_48px_oklch(0_0_0/0.12)]"
        style={{ width: Math.min(CARD, window.innerWidth - 32), top: pos?.top ?? 0, left: pos?.left ?? 0, visibility: pos ? "visible" : "hidden" }}
      >
        <p id="tour-line" className="text-[15px] leading-snug text-ink md:text-[13px]">{phone && step.phoneLine ? step.phoneLine : step.line}</p>
        <div className="mt-4 flex items-center gap-2">
          <span className="num text-[13px] text-ink-3 md:text-[12px]">{i + 1} of {TOUR_STEPS.length}</span>
          <span className="flex-1" />
          <Button onClick={finish} className="h-11 md:h-7">Skip</Button>
          <Button data-next variant="primary" onClick={advance} className="h-11 md:h-7">{last ? "Done" : "Next"}</Button>
        </div>
      </div>
    </>
  );
}
