"use client";

import { useSyncExternalStore } from "react";

type Toast = { id: number; text: string; undo?: () => void };

let items: Toast[] = [];
let next = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function toast(text: string, undo?: () => void) {
  const id = next++;
  items = [...items.slice(-1), { id, text, undo }];
  emit();
  setTimeout(() => dismiss(id), 4200);
  return id;
}

function dismiss(id: number) {
  items = items.filter((t) => t.id !== id);
  emit();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const empty: Toast[] = [];

export function Toaster() {
  const list = useSyncExternalStore(subscribe, () => items, () => empty);
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+92px)] z-[60] flex flex-col items-center gap-2 px-4 lg:inset-x-auto lg:right-5 lg:bottom-5 lg:items-end lg:px-0"
    >
      {list.map((t) => (
        <div
          key={t.id}
          className="rise pointer-events-auto flex w-full max-w-sm items-center justify-between gap-6 rounded-[10px] bg-ink px-4 py-3 text-[15px] text-bg shadow-[0_8px_24px_oklch(0_0_0/0.18)] lg:w-auto lg:min-w-64 lg:rounded-menu lg:px-3.5 lg:py-2.5 lg:text-[13px]"
        >
          <span>{t.text}</span>
          {t.undo && (
            <button
              className="font-medium text-[oklch(0.8_0.08_290)]"
              onClick={() => {
                t.undo?.();
                dismiss(t.id);
              }}
            >
              Undo
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
