"use client";

import { Dialog } from "@/ui/dialog";
import { Kbd } from "@/ui/kbd";
import { useMod } from "@/lib/device";
import { sections } from "./shortcut-rows";

export function ShortcutSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const mod = useMod();
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Keyboard shortcuts" className="teacher w-[min(640px,calc(100vw-32px))]">
      <div className="grid grid-cols-2 gap-x-10 gap-y-6 p-6">
        {sections(mod).map((s) => (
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
