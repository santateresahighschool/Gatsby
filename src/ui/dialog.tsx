"use client";

import * as D from "@radix-ui/react-dialog";
import { cn } from "@/lib/cn";
import { useKeyboardInset } from "@/lib/keyboard-inset";

export function Dialog({
  open,
  onOpenChange,
  title,
  children,
  className,
  top = "12vh",
  instant,
  sheet,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  children: React.ReactNode;
  className?: string;
  top?: string;
  instant?: boolean;
  sheet?: boolean;
}) {
  useKeyboardInset(open && !!sheet);
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className={cn("overlay fixed inset-0 z-40", !instant && "data-[state=open]:animate-[rise_160ms_var(--ease)_both]")} />
        <D.Content
          aria-describedby={undefined}
          style={{ top }}
          className={cn(
            "fixed left-1/2 z-50 w-[min(560px,calc(100vw-32px))] -translate-x-1/2 rounded-sheet border border-line bg-bg shadow-[0_16px_48px_oklch(0_0_0/0.12)] outline-none",
            !instant && "data-[state=open]:animate-[rise_180ms_var(--ease)_both]",
            sheet && "max-[899px]:!top-auto max-[899px]:bottom-[var(--kb,0px)] max-[899px]:left-0 max-[899px]:!w-full max-[899px]:max-h-[min(90dvh,calc(var(--vvh,100dvh)-12px))] max-[899px]:translate-x-0 max-[899px]:overflow-y-auto max-[899px]:rounded-b-none max-[899px]:border-x-0 max-[899px]:border-b-0 max-[899px]:pb-[env(safe-area-inset-bottom)]",
            className,
          )}
        >
          <D.Title className="sr-only">{title}</D.Title>
          {children}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
