"use client";

import { Dialog } from "@/ui/dialog";
import { Kbd } from "@/ui/kbd";
import { useMod } from "@/lib/device";

const sections = (mod: string): { title: string; rows: [string, string[]][] }[] => [
  {
    title: "Anywhere",
    rows: [
      ["Command menu", [mod.replace("+", ""), "K"]],
      ["New shift", ["C"]],
      ["Go to Today, Review, Signups", ["G", "T / R / S"]],
      ["Go to Calendar, Students, Paper", ["G", "C / U / P"]],
      ["Go to Settings", ["G", ","]],
      ["Hide or show the sidebar", ["["]],
      ["Hide or show the side panel", ["]"]],
      ["Shortcuts", ["?"]],
      ["Back one layer", ["Esc"]],
    ],
  },
  {
    title: "Lists",
    rows: [
      ["Move", ["J", "K"]],
      ["Select", ["X"]],
      ["Select a range", ["⇧", "Click"]],
      ["Peek", ["Space"]],
      ["Open", ["Enter"]],
      ["Mark present", ["A"]],
      ["Mark absent", ["N"]],
      ["Assign people to a shift", ["I"]],
      ["Show the check-in word", ["W"]],
      ["In Assign, move and pick", ["W / S", "Space"]],
      ["Search", ["/"]],
    ],
  },
  {
    title: "Calendar",
    rows: [
      ["Last week, next week", ["Q", "E"]],
      ["Last week, next week", ["←", "→"]],
    ],
  },
  {
    title: "Review",
    rows: [
      ["Present", ["D", "→"]],
      ["Absent", ["A", "←"]],
      ["Undo", ["Z"]],
    ],
  },
];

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
