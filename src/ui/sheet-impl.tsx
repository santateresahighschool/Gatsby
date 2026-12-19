"use client";

import { useRef } from "react";
import { Drawer as V } from "vaul";
import { cn } from "@/lib/cn";
import { useKeyboardInset } from "@/lib/keyboard-inset";
import { useSheetHistory } from "@/lib/sheet-history";
import type { SheetProps } from "./drawer";

// A floating sheet over a dimmed page, not a full-height modal (Linear mobile).
export default function SheetImpl({ open, onOpenChange, title, children, className, flush }: SheetProps) {
  useKeyboardInset(open);
  const content = useRef<HTMLDivElement>(null);
  useSheetHistory(open, () => onOpenChange(false));
  return (
    <V.Root open={open} onOpenChange={onOpenChange}>
      <V.Portal>
        <V.Overlay className="overlay fixed inset-0 z-40" />
        <V.Content
          ref={content}
          tabIndex={-1}
          aria-describedby={undefined}
          // Focus lands on the sheet itself (preventDefault stops Radix moving it on to the first input), so Tab and screen readers start inside it and no keyboard pops up on the Request hours inputs.
          onOpenAutoFocus={(e) => { e.preventDefault(); content.current?.focus({ preventScroll: true }); }}
          className={cn(
            "student fixed z-50 mx-auto max-h-[calc(var(--vvh,100dvh)-12px)] overflow-y-auto bg-bg px-6 pt-3 outline-none",
            flush
              ? "inset-x-0 bottom-[var(--kb,0px)] max-w-none rounded-t-[20px] pb-[calc(env(safe-area-inset-bottom)+16px)] shadow-[0_-8px_32px_oklch(0_0_0/0.10)]"
              : "inset-x-2 bottom-[calc(var(--kb,0px)+env(safe-area-inset-bottom)+8px)] max-w-[414px] rounded-[20px] pb-6 shadow-[0_16px_48px_oklch(0_0_0/0.16)]",
            className,
          )}
        >
          <div className="mx-auto mb-5 h-[5px] w-9 rounded-full bg-line" />
          <V.Title className="sr-only">{title}</V.Title>
          <div className="max-h-[calc(100dvh-env(safe-area-inset-top)-env(safe-area-inset-bottom)-96px)] overflow-y-auto overscroll-contain">{children}</div>
        </V.Content>
      </V.Portal>
    </V.Root>
  );
}

