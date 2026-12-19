"use client";

import * as D from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useRef } from "react";
import { cn } from "@/lib/cn";
import { useKeyboardInset } from "@/lib/keyboard-inset";
import type { DialogProps } from "./dialog";

export default function DialogImpl({
  open,
  onOpenChange,
  title,
  children,
  className,
  top = "12vh",
  instant,
  sheet,
  close,
}: DialogProps) {
  useKeyboardInset(open && !!sheet);
  const box = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className={cn("overlay fixed inset-0 z-40", !instant && "data-[state=open]:animate-[rise_160ms_var(--ease)_both]")} />
        <D.Content
          ref={box}
          aria-describedby={undefined}
          // Open on the button marked data-autofocus when there is one, and remember who had focus so it can go back there.
          onOpenAutoFocus={(e) => {
            const was = document.activeElement;
            opener.current = was instanceof HTMLElement && was !== document.body ? was : null;
            const first = box.current?.querySelector<HTMLElement>("[data-autofocus]:not(:disabled)");
            if (first) {
              e.preventDefault();
              first.focus();
            }
          }}
          onCloseAutoFocus={(e) => {
            const back = opener.current;
            opener.current = null;
            if (back?.isConnected) {
              e.preventDefault();
              back.focus();
            }
          }}
          style={{ top }}
          className={cn(
            "fixed left-1/2 z-50 w-[min(560px,calc(100vw-32px))] -translate-x-1/2 rounded-sheet border border-line bg-bg shadow-[0_16px_48px_oklch(0_0_0/0.12)] outline-none",
            !instant && "data-[state=open]:animate-[rise_180ms_var(--ease)_both]",
            sheet && "max-[899px]:!top-auto max-[899px]:bottom-[var(--kb,0px)] max-[899px]:inset-x-0 max-[899px]:mx-auto max-[899px]:!w-full max-[899px]:max-w-[480px] max-[899px]:max-h-[min(90dvh,calc(var(--vvh,100dvh)-12px))] max-[899px]:translate-x-0 max-[899px]:overflow-y-auto max-[899px]:rounded-b-none max-[479px]:border-x-0 max-[899px]:border-b-0 max-[899px]:pb-[env(safe-area-inset-bottom)]",
            className,
          )}
        >
          <D.Title className="sr-only">{title}</D.Title>
          {children}
          {close && (
            <D.Close aria-label="Close" className="absolute top-[21px] right-4 grid size-8 place-items-center rounded-control text-ink-3 hover:bg-panel hover:text-ink">
              <X size={16} strokeWidth={1.5} />
            </D.Close>
          )}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
