"use client";

import { useEffect, useRef, useState } from "react";
import type { SignupRow } from "@/db/types";
import { Button } from "@/ui/button";
import { Kbd } from "@/ui/kbd";
import { cn } from "@/lib/cn";
import { dayShort, hours } from "@/lib/time";
import { credit } from "./review-card";
import { FLAG, tally, type Decision } from "./stage";

const SIDES: Decision[] = ["present", "absent"];

// The last look before the marks are final. A bottom sheet on a phone and a centered panel on a desktop, listing the absences first
// because those are the ones that matter, with a one-tap fix for a wrong swipe. Enter confirms, Esc and "Back to cards" return.
export function Confirm({
  rows,
  pick,
  set,
  leaving,
  saving,
  error,
  onConfirm,
  onBack,
}: {
  rows: SignupRow[];
  pick: (r: SignupRow) => Decision | undefined;
  set: (id: string, to: Decision) => void;
  leaving: boolean;
  saving: boolean;
  error?: string;
  onConfirm: () => void;
  onBack: () => void;
}) {
  const [shown, setShown] = useState(false);
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  // Which list a row sits in is fixed when the sheet opens, so flipping a toggle changes its tint and leaves the order alone.
  const [home] = useState(() => new Map(rows.map((r) => [r.id, pick(r)])));
  const t = tally(rows, pick, (r) => (r.attendance === "missing_checkout" ? 0 : credit(r)));
  const total = t.present + t.absent;

  useEffect(() => {
    const raf = requestAnimationFrame(() => setShown(true));
    panel.current?.querySelector<HTMLElement>("[data-go]")?.focus({ preventScroll: true });
    return () => cancelAnimationFrame(raf);
  }, []);

  const keys = useRef({ onConfirm, onBack, saving, leaving });
  useEffect(() => {
    keys.current = { onConfirm, onBack, saving, leaving };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = keys.current;
      if (e.isComposing || k.leaving) return;
      // A palette or another dialog opened over the sheet owns the keys.
      if ([...document.querySelectorAll("[role=dialog]")].some((d) => d !== panel.current)) return;
      if (e.key === "Escape") {
        e.preventDefault();
        if (!k.saving) k.onBack();
      } else if (e.key === "Enter" && !e.repeat && !(e.target instanceof HTMLButtonElement && !e.target.hasAttribute("data-go"))) {
        e.preventDefault();
        if (!k.saving) k.onConfirm();
      } else if (e.key === "Tab") {
        const items = [...(panel.current?.querySelectorAll<HTMLElement>("button:not(:disabled)") ?? [])];
        if (!items.length) return;
        const at = items.indexOf(document.activeElement as HTMLElement);
        const next = e.shiftKey ? (at <= 0 ? items.length - 1 : at - 1) : at === items.length - 1 ? 0 : at + 1;
        e.preventDefault();
        items[next].focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const list = (side: Decision) => rows.filter((r) => home.get(r.id) === side);
  const absent = list("absent");
  const present = list("present");

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center min-[900px]:items-center" data-s={shown && !leaving ? "in" : "out"}>
      <div className="confirm-scrim absolute inset-0 bg-ink/40" onClick={() => !saving && !leaving && onBack()} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        className="confirm-panel relative flex max-h-[85dvh] w-full flex-col rounded-t-sheet bg-bg shadow-[0_8px_32px_oklch(0_0_0/0.08)] min-[900px]:max-h-[80dvh] min-[900px]:w-[440px] min-[900px]:rounded-sheet"
      >
        <div className="flex flex-col gap-1 px-5 pt-6 pb-4">
          <h2 id="confirm-title" className="display text-[20px] leading-7">
            Confirm {total} {total === 1 ? "decision" : "decisions"}
          </h2>
          <p className="num text-[13px] text-ink-3 max-[899px]:text-[15px]">
            {t.present} Present, {t.absent} Absent, {hours(t.hours)} hours
          </p>
        </div>
        <div className="scroll-y min-h-0 flex-1 border-t border-line">
          {absent.map((r) => (
            <Row key={r.id} r={r} state={pick(r)} set={set} disabled={saving} />
          ))}
          {present.length > 0 && (
            <>
              <button
                onClick={() => setOpen((o) => !o)}
                aria-expanded={open}
                className="flex h-12 w-full items-center justify-between px-5 text-left text-[13px] text-ink-2 hover:bg-panel max-[899px]:h-14 max-[899px]:text-[15px]"
              >
                <span className="num">{present.length} present</span>
                <span className="text-ink-3">{open ? "hide" : "show"}</span>
              </button>
              {open && present.map((r) => <Row key={r.id} r={r} state={pick(r)} set={set} disabled={saving} />)}
            </>
          )}
        </div>
        {error && (
          <p role="alert" className="border-t border-line px-5 py-3 text-[13px] text-bad max-[899px]:text-[15px]">
            {error}
          </p>
        )}
        <div className="flex flex-col gap-1 border-t border-line px-5 pt-4 pb-[calc(env(safe-area-inset-bottom)+20px)] min-[900px]:flex-row-reverse min-[900px]:items-center min-[900px]:justify-between min-[900px]:pb-4">
          <Button data-go variant="primary" size="sheet" pending={saving} onClick={onConfirm} className="min-[900px]:shrink-0">
            {error ? "Retry" : `Confirm ${total}`}
            <Kbd className="border-white/30 bg-transparent text-white/80 max-[899px]:hidden">Enter</Kbd>
          </Button>
          <Button variant="quiet" disabled={saving || leaving} onClick={onBack} className="h-11 text-[15px] min-[900px]:h-9 min-[900px]:text-[13px]">
            Back to cards <Kbd className="max-[899px]:hidden">Esc</Kbd>
          </Button>
        </div>
      </div>
    </div>
  );
}

function Row({ r, state, set, disabled }: { r: SignupRow; state?: Decision; set: (id: string, to: Decision) => void; disabled: boolean }) {
  return (
    <div
      className={cn(
        "flex min-h-14 items-center gap-3 border-b border-l-2 border-b-line/70 px-4 py-2 transition-colors",
        state === "absent" ? "border-l-bad bg-bad/[0.05]" : "border-l-transparent",
      )}
    >
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-[13px] font-medium max-[899px]:text-[16px]">{r.student.name}</span>
        <span className={cn("truncate text-[12px] max-[899px]:text-[15px]", r.flag ? "text-warn" : "text-ink-3")}>
          {r.flag ? `${FLAG[r.flag]}, ` : ""}
          {r.shift.title}, {dayShort(r.shift.date)}
        </span>
      </div>
      <div role="group" aria-label={`${r.student.name}: present or absent`} className="flex shrink-0 rounded-control bg-panel p-0.5 max-[899px]:rounded-full max-[899px]:p-1">
        {SIDES.map((s) => (
          <button
            key={s}
            aria-pressed={state === s}
            disabled={disabled}
            onClick={() => set(r.id, s)}
            className={cn(
              "h-8 rounded-[5px] px-3 text-[12px] font-medium text-ink-2 transition-colors max-[899px]:h-10 max-[899px]:rounded-full max-[899px]:px-4 max-[899px]:text-[15px]",
              state === s && "bg-bg text-ink shadow-[0_0_0_1px_var(--line)] max-[899px]:shadow-[0_1px_3px_oklch(0_0_0/0.08)]",
            )}
          >
            {s === "present" ? "Present" : "Absent"}
          </button>
        ))}
      </div>
    </div>
  );
}
