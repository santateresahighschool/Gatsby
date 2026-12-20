"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "@/lib/write";
import { Button } from "@/ui/button";
import { layerOpen } from "@/features/teacher/use-hotkeys";
import { useTeacher } from "@/features/teacher/store";
import { ClipVideo, useClipClaim } from "./clip-corner";
import { clipFor } from "./clips";
import { deviceOf, isStray, lineFor, routeMet, sameBox, settling as inMotion, shouldStart, stepKey, targetsFor, tourKey, FRESH_STEPS, TOUR_STEPS, isFresh, readSaved, savedStep, stepsFor } from "./tour-steps";

type Box = { top: number; left: number; width: number; height: number };

const CARD = 288;
const GAP = 12;
const PAD = 4;

// Storage can throw in private windows; the tour then simply offers itself again next visit.
function read(store: "local" | "session", key: string) {
  try {
    return (store === "local" ? localStorage : sessionStorage).getItem(key);
  } catch {
    return null;
  }
}

function save(store: "local" | "session", key: string, value: string | null) {
  try {
    const s = store === "local" ? localStorage : sessionStorage;
    if (value === null) s.removeItem(key);
    else s.setItem(key, value);
  } catch {
    // Nothing to keep the flag in, so the tour may show again next visit, which is harmless.
  }
}

function findTarget(selectors: string[]): HTMLElement | null {
  for (const sel of selectors) {
    for (const el of document.querySelectorAll<HTMLElement>(sel)) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return el;
    }
  }
  return null;
}

function typing(t: EventTarget | null) {
  return t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));
}

// Below a target in the lower half would run off the screen, so the card goes above it; a target in the rail gets the card beside it.
function place(box: Box | null, h: number): { top: number; left: number } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = Math.min(CARD, vw - 32);
  if (!box) return { top: Math.max(16, vh - h - 96), left: (vw - w) / 2 };
  const clampX = (x: number) => Math.min(Math.max(16, x), vw - w - 16);
  const clampY = (y: number) => Math.min(Math.max(16, y), vh - h - 16);
  if (box.top + box.height / 2 > vh / 2) return { top: clampY(box.top - h - GAP), left: clampX(box.left + box.width / 2 - w / 2) };
  if (box.left + box.width + GAP + w < vw / 2) return { top: clampY(box.top), left: box.left + box.width + GAP };
  return { top: clampY(box.top + box.height + GAP), left: clampX(box.left) };
}

// The walk through the console, mounted once in the shell so it survives moving between sections. Each step is finished by
// doing its task. A press anywhere else pauses the tour into a small pill instead of ending it, and Resume picks the same
// step back up, on the right page.
export function Tour({ personId }: { personId: string }) {
  const t = useTeacher();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [i, setI] = useState<number | null>(null);
  const [fresh, setFresh] = useState(false);
  const steps = fresh ? FRESH_STEPS : TOUR_STEPS;
  const [paused, setPaused] = useState(false);
  const [settling, setSettling] = useState(false);
  const [box, setBox] = useState<Box | null>(null);
  const [phone, setPhone] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLDivElement>(null);
  const device = useRef("desktop");
  const started = useRef(false);
  const creating = useRef(false);
  useEffect(() => {
    creating.current = t.creating.open;
  });

  // Start: the address asks for it, or a first visit to an empty school on a device that has not seen it.
  useEffect(() => {
    device.current = deviceOf(window.innerWidth);
    const asked = params.get("tour");
    const done = read("local", tourKey(personId, device.current)) === "done";
    if (asked) {
      const url = new URL(window.location.href);
      url.searchParams.delete("tour");
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    }
    const saved = read("session", stepKey(personId));
    if (asked) save("session", stepKey(personId), null);
    if (!asked && !started.current && saved !== null && !done && i === null) {
      const at = readSaved(saved);
      if (at && at.n < stepsFor(at.fresh).length) {
        started.current = true;
        requestAnimationFrame(() => (setFresh(at.fresh), setI(at.n), setPaused(true)));
        return;
      }
    }
    if (i === null && !started.current && shouldStart({ asked, done, path: pathname, shifts: t.shifts.length, students: t.students.length })) {
      const empty = isFresh(t.shifts.length, t.students.length);
      save("session", stepKey(personId), savedStep(0, empty));
      started.current = true;
      requestAnimationFrame(() => (setFresh(empty), setI(0)));
    }
    // Runs on arrival and when the address asks again; the state it reads is the start-up state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [personId, params]);

  const finish = useCallback(
    (all: boolean) => {
      save("local", tourKey(personId, device.current), "done");
      save("session", stepKey(personId), null);
      setI(null);
      setPaused(false);
      setSettling(false);
      // Settings is where the replay lives, so a tour that ends there has nothing to add.
      if (all && !pathname.startsWith("/teacher/settings")) toast("Tour done. Replay it any time from Settings.");
    },
    [personId, pathname],
  );

  const goTo = useCallback((n: number) => {
    save("session", stepKey(personId), savedStep(n, fresh));
    setI(n);
  }, [personId, fresh]);

  const step = i === null ? null : steps[i];
  const stepClip = clipFor(step?.clip);
  useClipClaim("tour", 2, step && !paused && !settling ? step.clip : null);

  const measure = useCallback(() => {
    if (!step) return;
    const el = findTarget(targetsFor(step));
    const r = el?.getBoundingClientRect();
    setPhone(deviceOf(window.innerWidth) === "phone");
    const next = r ? { top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 } : null;
    setBox((was) => (sameBox(was, next) ? was : next));
  }, [step]);

  // The target moves when a sheet opens or the page changes, and a sheet slides in by CSS that no observer sees, so after
  // every change the ring is measured each frame until the motion has settled.
  useEffect(() => {
    if (!step) return;
    let raf = 0;
    let last = performance.now();
    const tick = () => {
      measure();
      raf = inMotion(performance.now(), last) ? requestAnimationFrame(tick) : 0;
    };
    const again = () => {
      last = performance.now();
      if (!raf) raf = requestAnimationFrame(tick);
    };
    again();
    const seen = new MutationObserver(again);
    seen.observe(document.body, { childList: true, subtree: true });
    window.addEventListener("resize", again);
    document.addEventListener("transitionend", again, true);
    document.addEventListener("animationend", again, true);
    return () => {
      cancelAnimationFrame(raf);
      seen.disconnect();
      window.removeEventListener("resize", again);
      document.removeEventListener("transitionend", again, true);
      document.removeEventListener("animationend", again, true);
    };
  }, [measure, step, pathname]);

  useLayoutEffect(() => {
    if (card.current) setPos(place(box, card.current.offsetHeight));
  }, [box, i, phone, paused, settling]);

  // The task is done: hide the card at once, and move on once whatever it opened (the shift form) has been closed.
  const complete = useCallback(() => {
    if (i === null) return;
    if (i + 1 >= steps.length) return finish(true);
    if (layerOpen() || "create" in steps[i].done) setSettling(true);
    else goTo(i + 1);
  }, [i, steps, finish, goTo]);

  useEffect(() => {
    if (!settling || i === null) return;
    const id = window.setInterval(() => {
      if (layerOpen() || creating.current) return;
      setSettling(false);
      goTo(i + 1);
    }, 200);
    return () => window.clearInterval(id);
  }, [settling, i, goTo]);

  // Doing the task finishes the step: arriving at its page, opening the form, or pressing its key. Doing it while paused
  // counts too, since the press that paused the tour is often the one that did the task another way.
  useEffect(() => {
    if (!step || settling) return;
    const met = ("route" in step.done && routeMet(pathname, step.done.route)) || ("create" in step.done && t.creating.open);
    if (!met) return;
    const id = requestAnimationFrame(() => (setPaused(false), complete()));
    return () => cancelAnimationFrame(id);
  }, [step, settling, pathname, t.creating.open, complete]);

  useEffect(() => {
    if (!step || paused || settling || !("key" in step.done)) return;
    const keys = step.done.key;
    const onKey = (e: KeyboardEvent) => {
      if (e.isComposing || e.metaKey || e.ctrlKey || typing(e.target) || layerOpen() || e.repeat) return;
      if (keys.includes(e.key.toLowerCase())) complete();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, paused, settling, complete]);

  // A stray press pauses the tour; it never ends it.
  useEffect(() => {
    if (!step || paused || settling) return;
    const onDown = (e: PointerEvent) => {
      const el = e.target instanceof Element ? e.target : null;
      if (!el) return;
      const target = findTarget(targetsFor(step));
      const route = "route" in step.done ? step.done.route : null;
      const hit = {
        // The corner clip belongs to the tour: pressing its buttons is not a stray click.
        inTour: !!(card.current?.contains(el) || pill.current?.contains(el) || el.closest("[data-clip]")),
        onTarget: !!(target?.contains(el) || (route && el.closest(`a[href="${route}"]`))),
        onTask: !!(step.allow && el.closest(step.allow) && (step.allow !== "button" || /new shift/i.test(`${el.closest("button")?.textContent} ${el.closest("button")?.getAttribute("aria-label")}`))),
      };
      // The More sheet is part of reaching a section behind it.
      if (step.behindMore && el.closest('[role="dialog"]')) return;
      if (isStray(hit)) setPaused(true);
    };
    window.addEventListener("pointerdown", onDown, true);
    return () => window.removeEventListener("pointerdown", onDown, true);
  }, [step, paused, settling]);

  const resume = () => {
    if (!step) return;
    setPaused(false);
    if (step.page && pathname !== step.page) router.push(step.page);
  };

  if (i === null || !step || settling) return null;
  const last = i === steps.length - 1;

  if (paused) {
    return (
      <div
        ref={pill}
        role="region"
        aria-label="Tour paused"
        className="enter-fade fixed bottom-24 left-1/2 z-[61] flex -translate-x-1/2 items-center gap-1 rounded-full border border-line bg-bg py-1 pr-1 pl-4 shadow-[0_8px_24px_oklch(0_0_0/0.12)] min-[900px]:bottom-6"
      >
        <span className="num whitespace-nowrap pr-2 text-[13px] text-ink-2">Paused, {i + 1} of {steps.length}</span>
        <Button variant="primary" onClick={resume} className="h-9 rounded-full px-4 max-[899px]:h-11">Resume</Button>
        <Button onClick={() => finish(false)} className="h-9 rounded-full px-3 max-[899px]:h-11">End</Button>
      </div>
    );
  }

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
        role="region"
        aria-live="polite"
        aria-label={`Tour, step ${i + 1} of ${steps.length}`}
        className="enter-fade fixed z-[61] rounded-sheet border border-line bg-bg p-4 shadow-[0_16px_48px_oklch(0_0_0/0.12)]"
        style={{ width: Math.min(CARD, window.innerWidth - 32), top: pos?.top ?? 0, left: pos?.left ?? 0, visibility: pos ? "visible" : "hidden" }}
      >
        {phone && stepClip && <ClipVideo key={stepClip.key} clip={stepClip} className="mb-3" />}
        <p className="text-[15px] leading-snug text-ink md:text-[13px]">{lineFor(step, { phone, empty: t.reviewCount === 0 })}</p>
        <div className="mt-4 flex items-center gap-2">
          <span className="num text-[13px] text-ink-3 md:text-[12px]">{i + 1} of {steps.length}</span>
          <span className="flex-1" />
          <Button onClick={() => finish(false)} className="h-11 md:h-7">End</Button>
          <Button onClick={() => (last ? finish(true) : goTo(i + 1))} className="h-11 md:h-7">{last ? "Done" : "Skip step"}</Button>
        </div>
      </div>
    </>
  );
}
