"use client";

import { useSyncExternalStore } from "react";
import { Drawer as V } from "vaul";
import * as D from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";
import { Dialog } from "./dialog";
import { useKeyboardInset } from "@/lib/keyboard-inset";

// A floating sheet over a dimmed page, not a full-height modal (Linear mobile).
export function Sheet({
  open,
  onOpenChange,
  title,
  children,
  className,
  flush,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  children: React.ReactNode;
  className?: string;
  flush?: boolean;
}) {
  useKeyboardInset(open);
  return (
    <V.Root open={open} onOpenChange={onOpenChange}>
      <V.Portal>
        <V.Overlay className="overlay fixed inset-0 z-40" />
        <V.Content
          aria-describedby={undefined}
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

const wide = "(min-width: 900px)";
const watch = (l: () => void) => {
  const m = matchMedia(wide);
  m.addEventListener("change", l);
  return () => m.removeEventListener("change", l);
};
const useWide = () => useSyncExternalStore(watch, () => matchMedia(wide).matches, () => false);

// One detail surface for both frames: the bottom sheet on a phone, a centered dialog from 900px up.
export function Panel(props: { open: boolean; onOpenChange: (v: boolean) => void; title: string; children: React.ReactNode; className?: string }) {
  const desktop = useWide();
  if (!desktop) return <Sheet {...props} />;
  const { open, onOpenChange, title, children } = props;
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={title} top="14vh" className="w-[min(440px,calc(100vw-32px))] p-6">
      {children}
      <D.Close aria-label="Close" className="absolute top-4 right-4 grid size-8 place-items-center rounded-control text-ink-3 hover:bg-panel hover:text-ink">
        <X size={16} strokeWidth={1.5} />
      </D.Close>
    </Dialog>
  );
}
