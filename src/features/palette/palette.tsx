"use client";

import { Dialog } from "@/ui/dialog";
import { lazyIdle } from "@/lib/lazy";
import { useTeacher } from "@/features/teacher/store";

// The command menu's code (cmdk and the page list) loads after first paint, so opening it the first time is still instant.
const Body = lazyIdle(() => import("./palette-body"));

export function Palette() {
  const t = useTeacher();
  return (
    <Dialog open={t.paletteOpen} onOpenChange={t.setPaletteOpen} title="Command menu" top="14vh" instant className="teacher w-[min(580px,calc(100vw-32px))] overflow-hidden">
      <Body />
    </Dialog>
  );
}
