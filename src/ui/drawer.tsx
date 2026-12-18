"use client";

import { Drawer as V } from "vaul";
import { cn } from "@/lib/cn";

// A floating sheet over a dimmed page, not a full-height modal (Linear mobile).
export function Sheet({
  open,
  onOpenChange,
  title,
  children,
  className,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <V.Root open={open} onOpenChange={onOpenChange}>
      <V.Portal>
        <V.Overlay className="overlay fixed inset-0 z-40" />
        <V.Content
          aria-describedby={undefined}
          className={cn(
            "student fixed inset-x-2 bottom-[calc(env(safe-area-inset-bottom)+8px)] z-50 mx-auto max-w-[414px] rounded-[20px] bg-bg px-6 pt-3 pb-6 shadow-[0_16px_48px_oklch(0_0_0/0.16)] outline-none",
            className,
          )}
        >
          <div className="mx-auto mb-5 h-[5px] w-9 rounded-full bg-line" />
          <V.Title className="sr-only">{title}</V.Title>
          {children}
        </V.Content>
      </V.Portal>
    </V.Root>
  );
}
