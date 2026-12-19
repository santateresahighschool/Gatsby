"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { StudentWithHours } from "@/db";
import { cn } from "@/lib/cn";
import { useDeviceChoice } from "@/lib/device";
import { useFlag, useSetting } from "@/features/settings/use-flags";
import { fmtHours } from "./fmt";
import { catchUpLine } from "./board-text";
import { Header, Pills } from "./header";
import { goalShare } from "./goal-share";

export function LeaderboardView({ rows, viewerId, goal = 0, term = "" }: { rows: StudentWithHours[]; viewerId: string; goal?: number; term?: string }) {
  const viewer = rows.find((r) => r.id === viewerId) ?? { grade: null };
  const hasGrade = viewer.grade !== null && viewer.grade !== undefined;
  const [pick, setScope] = useDeviceChoice<"grade" | "school">("gatsby.board", "grade", ["grade", "school"]);
  const gradeOnly = useSetting("feature.leaderboard") === "grade";
  const ranks = useFlag("ranks_to_students");
  // A student without a grade has no grade board, so they see the school's.
  const scope = !hasGrade ? "school" : gradeOnly ? "grade" : pick;

  // My row gets a pinned copy above the tab bar (or at the top) only once the real row is fully out of view, so the copy never
  // slides over a neighbour the way a sticky row does when it is just barely off screen.
  const mineRef = useRef<HTMLDivElement>(null);
  const [pin, setPin] = useState<"top" | "bottom" | null>(null);

  const scoped = scope === "grade" ? rows.filter((r) => r.grade === viewer.grade) : !hasGrade && gradeOnly ? [] : rows;
  // Competition ranking: ties share the best place, and everyone at 0.0 folds into one row.
  const key = (h: number) => Math.round(h * 10);
  const place = (h: number) => 1 + scoped.filter((r) => key(r.hours) > key(h)).length;
  const tied = (h: number) => scoped.filter((r) => key(r.hours) === key(h)).length > 1;
  const earned = scoped.filter((r) => key(r.hours) > 0);
  const zeros = scoped.filter((r) => key(r.hours) === 0);
  // The one extra line under my row: how far the next person up is, by the same tenth-of-an-hour ties the ranks use.
  const mine = scoped.find((r) => r.id === viewerId);
  const above = mine && earned.length ? scoped.filter((r) => key(r.hours) > key(mine.hours)).sort((a, b) => a.hours - b.hours)[0] : undefined;
  const catchUp = above && mine ? catchUpLine(above.hours - mine.hours, place(above.hours)) : null;
  const list: Line[] = earned.map((r) => ({
    id: r.id,
    label: r.id === viewerId ? "You" : r.name,
    rank: `${tied(r.hours) ? "=" : ""}${place(r.hours)}`,
    hours: r.hours,
    me: r.id === viewerId,
  }));
  if (zeros.length === 1) {
    const r = zeros[0];
    list.push({ id: r.id, label: r.id === viewerId ? "You" : r.name, rank: String(earned.length + 1), hours: 0, me: r.id === viewerId });
  } else if (zeros.length > 1) {
    const me = zeros.some((r) => r.id === viewerId);
    list.push({ id: "zeros", label: me ? `You and ${zeros.length - 1} more` : `${zeros.length} students`, rank: `=${earned.length + 1}`, hours: 0, me });
  }
  const pinned = list.find((r) => r.me);
  useEffect(() => {
    const el = mineRef.current;
    if (!el) return setPin(null);
    const io = new IntersectionObserver(
      ([e]) => setPin(e.isIntersecting ? null : e.boundingClientRect.top < (e.rootBounds?.top ?? 0) ? "top" : "bottom"),
      { root: el.closest("main"), rootMargin: `0px 0px -${matchMedia("(min-width: 900px)").matches ? 0 : BOTTOM}px 0px` },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [scope, pinned?.id]);

  return (
    <div>
      <Header title="Leaderboard" install />
      {term && <p className="px-5 text-ink-3">{term}</p>}
      {hasGrade && (
        <Pills
          value={scope}
          onChange={setScope}
          items={[
            { id: "grade", label: `Grade ${viewer.grade}` },
            ...(gradeOnly ? [] : [{ id: "school" as const, label: "School" }]),
          ]}
        />
      )}
      <div className="px-5 pt-2">
        {list.length === 0 && <p className="pt-4 text-ink-2">{!hasGrade && gradeOnly ? "Your grade isn't set yet, so there is no board for you. Ask your adviser." : "No one yet."}</p>}
        {list.map((r) => (
          <div key={r.id} ref={r.me ? mineRef : undefined}>
            <Row r={r} catchUp={ranks ? catchUp : null} ranks={ranks} goal={goal} />
            {r.me && r.hours === 0 && (
              <Link href="/shifts" className="-mx-5 flex min-h-11 items-center px-5 font-medium text-accent active:opacity-60">
                Sign up for a shift to get on the board
              </Link>
            )}
          </div>
        ))}
      </div>
      {pin && pinned && (
        <div
          aria-hidden
          className={cn(
            "student fixed inset-x-0 z-30 mx-auto max-w-[430px] bg-wash px-5 min-[900px]:right-2 min-[900px]:left-56 min-[900px]:max-w-none min-[900px]:bg-transparent min-[900px]:px-0",
            pin === "top" ? "top-[env(safe-area-inset-top)] min-[900px]:top-2" : "bottom-[calc(env(safe-area-inset-bottom)+76px)] min-[900px]:bottom-2",
          )}
        >
          <div className="mx-auto min-[900px]:max-w-[1000px] min-[900px]:px-5">
            <Row r={pinned} catchUp={ranks ? catchUp : null} ranks={ranks} goal={goal} />
          </div>
        </div>
      )}
    </div>
  );
}

// The tab bar covers the bottom of the screen up to this height above the safe area (matches the pinned copy's bottom-[…+76px]).
const BOTTOM = 76;

type Line = { id: string; label: string; rank: string; hours: number; me: boolean };

function Row({ r, ranks, catchUp, goal }: { r: Line; ranks: boolean; catchUp: string | null; goal: number }) {
  return (
    <div className={cn("relative -mx-5 flex min-h-14 items-center justify-between px-5 min-[900px]:border-b min-[900px]:border-line", r.me && "bg-wash")}>
      <div className="flex min-w-0 items-center">
        {ranks && <span className="num w-12 shrink-0 font-medium text-ink-3 max-[259px]:w-8">{r.rank}</span>}
        <div className="min-w-0 py-2">
          <div className={cn("truncate", r.me && "font-medium")}>{r.label}</div>
          {r.me && catchUp && <div className="num text-ink-2">{catchUp}</div>}
        </div>
      </div>
      <span className="num shrink-0 pl-4 font-medium max-[259px]:pl-2">{fmtHours(r.hours)} h</span>
      {r.me && goal > 0 && r.hours > 0 && (
        <div role="img" aria-label={`${fmtHours(r.hours)} of ${goal} hours`} className="absolute inset-x-5 bottom-0 h-0.5 overflow-hidden rounded-full bg-line">
          <div className="fill h-full bg-accent" style={{ transform: `scaleX(${goalShare(r.hours, goal)})` }} />
        </div>
      )}
    </div>
  );
}
