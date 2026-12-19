"use client";

import { useState } from "react";
import type { SignupRow } from "@/db/types";
import { Button } from "@/ui/button";
import { Dialog } from "@/ui/dialog";
import { Kbd } from "@/ui/kbd";
import { touchFirst } from "@/lib/keyboard-inset";
import { hours } from "@/lib/time";
import { Segmented } from "@/features/teacher/header";
import { credit } from "./review-card";

export type Tweak = { delta: number; reason: string };
type Mode = "set" | "add";

const field = "w-full rounded-control border border-line bg-bg px-3 text-[13px] outline-none placeholder:text-ink-3 focus:border-accent h-9 max-[899px]:h-11 max-[899px]:text-[16px]";
const r2 = (n: number) => Math.round(n * 100) / 100;

// The hours sheet for one row (Deck's More, or the hours on a List row or Grid chip): set what this shift is worth, or add on top, with a reason the student reads. It stages a change on the
// row; nothing is written until the whole queue is confirmed, and only a present mark carries it, and Back or a new swipe never loses it.
export function HoursSheet({ row, tweak, onClose, onSave }: { row?: SignupRow; tweak?: Tweak; onClose: () => void; onSave: (t?: Tweak) => void }) {
  return (
    <Dialog open={!!row} onOpenChange={(o) => !o && onClose()} title="Hours for this shift" sheet top="22vh" className="teacher w-[min(420px,calc(100vw-32px))]">
      {row && <Form key={row.id} row={row} tweak={tweak} onSave={onSave} />}
    </Dialog>
  );
}

function Form({ row, tweak, onSave }: { row: SignupRow; tweak?: Tweak; onSave: (t?: Tweak) => void }) {
  const base = credit(row);
  const [mode, setMode] = useState<Mode>("set");
  const [value, setValue] = useState(tweak ? String(r2(base + tweak.delta)) : "");
  const [reason, setReason] = useState(tweak?.reason ?? "");
  const n = value.trim() === "" ? NaN : Number(value);
  const delta = Number.isFinite(n) ? r2(mode === "set" ? n - base : n) : 0;
  const total = r2(base + delta);
  const valid = delta !== 0 && total >= 0;
  const chips = mode === "set" ? [0.5, 1, 1.5, base].filter((c, i, a) => c > 0 && a.indexOf(c) === i) : [0.5, 1, 2];

  function submit() {
    if (valid) onSave({ delta, reason: reason.trim() });
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      onKeyDown={(e) => e.key === "Enter" && (e.metaKey || e.ctrlKey) && submit()}
      className="flex flex-col gap-3 p-4"
    >
      <p className="truncate text-[13px] text-ink-2 max-[899px]:text-[15px]">
        <span className="font-medium text-ink">{row.student.name}</span>, {row.shift.title}
      </p>
      <Segmented
        items={[
          { id: "set", label: "Set hours" },
          { id: "add", label: "Add hours" },
        ]}
        value={mode}
        onChange={(m) => {
          setMode(m);
          setValue("");
        }}
      />
      <div className="flex gap-1.5">
        {chips.map((c) => (
          <button key={c} type="button" onClick={() => setValue(String(c))} className={`num h-9 min-w-0 flex-1 rounded-control border text-[13px] max-[899px]:h-11 max-[899px]:text-[15px] ${Number(value) === c && value !== "" ? "border-accent bg-panel text-ink" : "border-line text-ink-2 hover:bg-panel"}`}>
            {mode === "add" ? "+" : ""}
            {hours(c)}
          </button>
        ))}
      </div>
      <input
        autoFocus={!touchFirst()}
        type="number"
        inputMode="decimal"
        step="any"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={mode === "set" ? `${hours(base)} now` : "Hours to add"}
        aria-label={mode === "set" ? "Hours for this shift" : "Hours to add"}
        className={`num ${field}`}
      />
      <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (optional, the student sees it)" aria-label="Reason" className={field} />
      <div className="flex items-center justify-between gap-3">
        <span className="num text-[13px] text-ink-3 max-[899px]:text-[15px]">
          {hours(base)} → {hours(total)}
        </span>
        <div className="flex gap-2">
          {tweak && (
            <Button type="button" variant="quiet" size="md" onClick={() => onSave(undefined)} className="max-[899px]:h-11">
              Clear
            </Button>
          )}
          <Button type="submit" variant="primary" size="md" disabled={!valid} className="max-[899px]:h-11">
            Save
            <Kbd className="border-white/25 bg-transparent text-white/70 max-[899px]:hidden">⌘↵</Kbd>
          </Button>
        </div>
      </div>
    </form>
  );
}
