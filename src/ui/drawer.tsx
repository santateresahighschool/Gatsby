"use client";

import { useState, useSyncExternalStore } from "react";
import { lazyIdle } from "@/lib/lazy";
import { Dialog } from "./dialog";
import { SheetLoading } from "./sheet-loading";

export type SheetProps = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  children: React.ReactNode;
  className?: string;
  flush?: boolean;
};

const Impl = lazyIdle<SheetProps>(() => import("./sheet-impl"), (p) => (p.open ? <SheetLoading /> : null));

// A floating sheet over a dimmed page, not a full-height modal (Linear mobile). The drawer library loads after first paint.
export function Sheet(props: SheetProps) {
  const [seen, setSeen] = useState(props.open);
  if (props.open && !seen) setSeen(true);
  return seen ? <Impl {...props} /> : null;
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
    <Dialog open={open} onOpenChange={onOpenChange} title={title} top="14vh" close className="w-[min(440px,calc(100vw-32px))] p-6">
      {children}
    </Dialog>
  );
}
