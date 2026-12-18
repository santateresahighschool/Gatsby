"use client";

import * as D from "@radix-ui/react-dialog";
import { cn } from "@/lib/cn";

export function Dialog({
  open,
  onOpenChange,
  title,
  children,
  className,
  top = "12vh",
  instant,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  children: React.ReactNode;
  className?: string;
  top?: string;
  instant?: boolean;
}) {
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
