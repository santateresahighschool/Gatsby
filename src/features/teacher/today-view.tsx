"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ShiftWithCounts } from "@/db/types";
import { Glyph, type GlyphState } from "@/ui/glyph";
import { Monitor } from "lucide-react";
import { openKioskWindow } from "@/features/kiosk/kiosk-menu";
import { Kbd } from "@/ui/kbd";
import { cn } from "@/lib/cn";
import { useSchoolClock } from "@/lib/school-clock";
import { range, weekdayShort } from "@/lib/time";
import { GroupHeader } from "./group";
import { Empty, ViewHeader } from "./header";
import { useTeacher } from "./store";
import { useHotkeys } from "./use-hotkeys";
import { SetupChecklist, WaitingRow, type Setup } from "./setup-checklist";
import { useListNav } from "./use-list-nav";
import { Tour } from "@/features/onboarding/tour";

type Group = { id: "live" | "later" | "done" | "soon"; label: string; glyph: GlyphState; rows: ShiftWithCounts[] };

function glyphFor(s: ShiftWithCounts, g: Group["id"]): GlyphState {
  if (g === "live") return "live";
  if (g === "done") return "done";
  if (g === "soon") return "open";
  return s.filled >= s.capacity ? "full" : s.filled > 0 ? "filling" : "open";
}

export function TodayView({ alerts, setup, personId }: { alerts?: React.ReactNode; setup?: Setup; personId?: string } = {}) {
  const { shifts, openCreate } = useTeacher();
  const router = useRouter();
  const now = useSchoolClock().now();
  const [shut, setShut] = useState<Record<string, boolean>>({});

  const today = shifts.filter((s) => s.date === now.date);
  const groups: Group[] = [
    { id: "live", label: "Live now", glyph: "live", rows: today.filter((s) => s.start <= now.time && now.time < s.end) },
    { id: "later", label: "Later", glyph: "open", rows: today.filter((s) => s.start > now.time) },
    { id: "done", label: "Done", glyph: "done", rows: today.filter((s) => s.end <= now.time) },
  ];
  const soon = shifts.filter((s) => s.date > now.date).slice(0, 3);
  const todayShown = groups.filter((g) => g.rows.length);
  const shown = soon.length ? [...todayShown, { id: "soon" as const, label: "Coming up", glyph: "open" as const, rows: soon }] : todayShown;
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
      {personId && <Tour personId={personId} />}
      {alerts}
      {setup && <WaitingRow count={setup.waiting} />}
      <div className="scroll-y flex-1">
        {/* With no shifts at all the checklist's own New shift step speaks, so the empty line stays quiet. */}
        {setup && <SetupChecklist setup={setup} />}
        {todayShown.length === 0 && !(setup && shifts.length === 0) && (
          <Empty action="New shift" k="C" onAction={() => openCreate({ date: now.date })}>
            No shifts today.
          </Empty>
        )}
        {shown.map((g) => (
          <section key={g.id}>
            <GroupHeader
              glyph={g.glyph}
              label={g.label}
              count={String(g.rows.length)}
              open={!shut[g.id]}
              onToggle={() => setShut((p) => ({ ...p, [g.id]: !p[g.id] }))}
              onAdd={g.id === "soon" ? undefined : () => openCreate({ date: now.date })}
            />
            {!shut[g.id] &&
              g.rows.map((s) => (
                <div
                  key={s.id}
                  data-row={s.id}
                  onMouseDown={() => nav.setCurrent(s.id)}
                  className="group/row relative grid h-8 grid-cols-[14px_136px_minmax(0,1.3fr)_minmax(0,1fr)_112px_64px_48px] items-center gap-3 pr-4 pl-8 hover:bg-panel [&>svg:first-of-type]:ml-0.5 max-[899px]:h-auto max-[899px]:min-h-14 max-[899px]:grid-cols-[14px_minmax(0,1fr)_auto] max-[899px]:gap-x-2 max-[899px]:gap-y-0 max-[899px]:py-2 max-[899px]:text-[16px]"
                >
                  {nav.current === s.id && <span className="absolute inset-y-0 left-0 w-0.5 bg-accent" />}
                  <Glyph state={glyphFor(s, g.id)} />
                  <span className="num truncate text-ink-3 max-[899px]:col-start-2 max-[899px]:row-start-2 max-[899px]:text-[13px]">
                    {g.id === "soon" && `${weekdayShort(s.date)} `}
                    {range(s.start, s.end)}
                    <span className="min-[900px]:hidden">{s.location && `  ${s.location}`}</span>
                  </span>
                  <Link href={`/teacher/signups?shift=${s.id}&view=all`} className="truncate font-medium after:absolute after:inset-0 max-[899px]:col-start-2 max-[899px]:row-start-1">
                    {s.title}
                  </Link>
                  <span className="truncate text-ink-3 max-[899px]:hidden">{s.location}</span>
                  <span className="flex items-center justify-end whitespace-nowrap max-[899px]:hidden">
                    {nav.current === s.id && g.id !== "live" ? (
                      <Kbd>↵</Kbd>
                    ) : (
                      g.id !== "done" && g.id !== "soon" && (
                        <Link
                          href={`/kiosk/${s.id}`}
                          className={cn(
                            "relative z-10 rounded-control px-2 text-[12px] text-ink-2 hover:bg-line hover:text-ink",
                            g.id === "live" ? "opacity-100" : "opacity-0 group-hover/row:opacity-100",
                          )}
                        >
                          Open kiosk
                        </Link>
                      )
                    )}
                    {g.id === "live" && (
                      <button
                        aria-label="Open kiosk in a new window"
                        title="Open kiosk in a new window"
                        onClick={() => openKioskWindow(s.id)}
                        className="relative z-10 ml-1 flex items-center rounded-control px-1.5 text-ink-3 hover:bg-line hover:text-ink"
                      >
                        <Monitor size={14} strokeWidth={1.5} />
                      </button>
                    )}
                  </span>
                  <span className="num text-right text-ink-2 max-[899px]:hidden">{g.id === "live" ? `${s.checkedIn} here` : ""}</span>
                  <span className="num text-right text-ink-2 max-[899px]:col-start-3 max-[899px]:row-span-2 max-[899px]:row-start-1 max-[899px]:self-center">
                    {s.filled}/{s.capacity}
                  </span>
                </div>
              ))}
          </section>
        ))}
      </div>
    </>
  );
}
