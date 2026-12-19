"use client";

import { Dialog } from "@/ui/dialog";
import { Kbd } from "@/ui/kbd";
import { usePathname } from "next/navigation";
import { useDeviceChoice, useMod } from "@/lib/device";
import { sections, viewFor } from "./shortcut-rows";

// Review's own fallback: List on a desktop, Deck on a phone (review-view.tsx), until the teacher picks.
const wide = () => typeof window === "undefined" || window.matchMedia("(min-width: 900px)").matches;

export function ShortcutSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const mod = useMod();
  const [mode] = useDeviceChoice("review-view", wide() ? "list" : "deck", ["list", "deck", "grid"] as const);
  const view = viewFor(usePathname(), mode);
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Keyboard shortcuts" className="teacher w-[min(640px,calc(100vw-32px))]">
      <div className="grid grid-cols-2 gap-x-10 gap-y-6 p-6">
        {sections(mod, view).map((s) => (
          <section key={s.title} className={s.title === "Anywhere" ? "row-span-2" : undefined}>
            <h2 className="mb-2 text-[12px] font-medium text-ink-3">{s.title}</h2>
            <ul>
              {s.rows.map(([label, keys]) => (
                <li key={label} className="flex min-h-8 items-center justify-between gap-4 text-[13px]">
                  <span>{label}</span>
                  <span className="flex shrink-0 items-center gap-1 whitespace-nowrap">
                    {keys.map((k) => (
                      <Kbd key={k}>{k}</Kbd>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Dialog>
  );
}
