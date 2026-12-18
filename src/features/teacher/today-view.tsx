"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ShiftWithCounts } from "@/db/types";
import { Glyph, type GlyphState } from "@/ui/glyph";
import { cn } from "@/lib/cn";
import { NOW, range } from "@/lib/time";
import { GroupHeader } from "./group";
import { Empty, ViewHeader } from "./header";
import { useTeacher } from "./store";
import { useHotkeys } from "./use-hotkeys";
import { useListNav } from "./use-list-nav";

type Group = { id: "live" | "later" | "done"; label: string; glyph: GlyphState; rows: ShiftWithCounts[] };

function glyphFor(s: ShiftWithCounts, g: Group["id"]): GlyphState {
  if (g === "live") return "live";
  if (g === "done") return "done";
  return s.filled >= s.capacity ? "full" : s.filled > 0 ? "filling" : "open";
}

export function TodayView({ alerts }: { alerts?: React.ReactNode } = {}) {
  const { shifts, openCreate } = useTeacher();
  const router = useRouter();
  const [shut, setShut] = useState<Record<string, boolean>>({});

  const today = shifts.filter((s) => s.date === NOW.date);
  const groups: Group[] = [
    { id: "live", label: "Live now", glyph: "live", rows: today.filter((s) => s.start <= NOW.time && NOW.time < s.end) },
    { id: "later", label: "Later", glyph: "open", rows: today.filter((s) => s.start > NOW.time) },
    { id: "done", label: "Done", glyph: "done", rows: today.filter((s) => s.end <= NOW.time) },
  ];
  const shown = groups.filter((g) => g.rows.length);
  const flat = shown.filter((g) => !shut[g.id]).flatMap((g) => g.rows.map((s) => s.id));
  const nav = useListNav(flat);

  const open = (id: string) => router.push(`/teacher/signups?shift=${id}&view=all`);
  useHotkeys({
    j: () => nav.move(1),
    k: () => nav.move(-1),
    enter: () => nav.current && open(nav.current),
  });

  return (
    <>
      <ViewHeader crumbs={["Today"]} />
      {alerts}
      <div className="scroll-y flex-1">
        {shown.length === 0 && <Empty>No shifts today. Press C.</Empty>}
        {shown.map((g) => (
          <section key={g.id}>
            <GroupHeader
              glyph={g.glyph}
              label={g.label}
              count={String(g.rows.length)}
              open={!shut[g.id]}
              onToggle={() => setShut((p) => ({ ...p, [g.id]: !p[g.id] }))}
              onAdd={() => openCreate({ date: NOW.date })}
            />
            {!shut[g.id] &&
              g.rows.map((s) => (
                <div
                  key={s.id}
                  data-row={s.id}
                  onMouseDown={() => nav.setCurrent(s.id)}
                  className="group/row relative flex h-9 items-center gap-3 px-4 hover:bg-panel"
                >
                  {nav.current === s.id && <span className="absolute inset-y-0 left-0 w-0.5 bg-accent" />}
                  <Glyph state={glyphFor(s, g.id)} />
                  <span className="num w-36 shrink-0 text-ink-3">{range(s.start, s.end)}</span>
                  <Link href={`/teacher/signups?shift=${s.id}&view=all`} className="truncate font-medium after:absolute after:inset-0">
                    {s.title}
                  </Link>
                  <span className="truncate text-ink-3">{s.location}</span>
                  <span className="ml-auto flex items-center gap-4">
                    {g.id !== "done" && (
                      <Link
                        href={`/kiosk/${s.id}`}
                        className={cn(
                          "relative z-10 rounded-control px-2 text-[12px] text-ink-2 hover:bg-line hover:text-ink",
                          g.id === "live" ? "opacity-100" : "opacity-0 group-hover/row:opacity-100",
                        )}
                      >
                        Open kiosk
                      </Link>
                    )}
                    <span className="num w-12 text-right text-ink-2">
                      {s.filled}/{s.capacity}
                    </span>
                  </span>
                </div>
              ))}
          </section>
        ))}
      </div>
    </>
  );
}
