"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { useDeviceChoice } from "@/lib/device";
import { useFlag, useSetting } from "@/features/settings/use-flags";
import { EMPTY_BOARD, type Boards, type Line } from "./board";
import { catchUpLine, goalLine, leadLine } from "./board-text";
import { fmtHoursMinutes } from "./hours-text";
import { Header, Pills } from "./header";
import { goalShare } from "./goal-share";
import { useBoardHidden } from "./use-board-hidden";

export function LeaderboardView({ boards, goal = 0, term = "" }: { boards: Boards; goal?: number; term?: string }) {
  const hasGrade = boards.viewerGrade !== null;
  const [pick, setScope] = useDeviceChoice<"grade" | "school">("gatsby.board", "grade", ["grade", "school"]);
  const gradeOnly = useSetting("feature.leaderboard") === "grade";
  const ranks = useFlag("ranks_to_students");
  // A student without a grade has no grade board, so they see the school's.
  const scope = !hasGrade ? "school" : gradeOnly ? "grade" : pick;

  // My row gets a pinned copy above the tab bar (or at the top) only once the real row is fully out of view, so the copy never
  // slides over a neighbour the way a sticky row does when it is just barely off screen.
  const mineRef = useRef<HTMLDivElement>(null);
  const [pin, setPin] = useState<"top" | "bottom" | null>(null);

  // The server ranked both boards in one pass and sent only the lines drawn; the one extra line under my row is how far
  // the next person up is.
  const board = (scope === "grade" ? boards.grade : !hasGrade && gradeOnly ? null : boards.school) ?? EMPTY_BOARD;
  const list = board.lines;
  const catchUp = board.chase ? catchUpLine(board.chase.gap, board.chase.place) : null;
  const meAt = list.findIndex((r) => r.me);
  const pinned = list[meAt];
  const [hidden, hide] = useBoardHidden();
  // Under my row: the gap to the next place up, or, when that is out of reach, my lead or the tie. It names no one.
  const note = !ranks || !pinned ? null : (catchUp ?? leadLine(pinned.rank, pinned.hours, list[meAt + 1]?.hours));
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
      <p className="px-5 text-ink-3">{term ? `This term · ${term}` : "This term"}</p>
      {hasGrade && (
        <Pills
          value={scope}
          onChange={setScope}
          items={[
            { id: "grade", label: `Grade ${boards.viewerGrade}` },
            ...(gradeOnly ? [] : [{ id: "school" as const, label: "School" }]),
          ]}
        />
      )}
      <div className="px-5 pt-2">
        {list.length === 0 && <p className="pt-4 text-ink-2">{!hasGrade && gradeOnly ? "Your grade isn't set yet, so there is no board for you. Ask your adviser." : "No one yet."}</p>}
        {list.map((r) =>
          r.more ? (
            <p key={r.id} className={cn("num py-1 text-ink-3", ranks && "pl-12 max-[259px]:pl-8")}>
              {r.more} more
            </p>
          ) : (
          <div key={r.id} ref={r.me ? mineRef : undefined}>
            <Row r={r} note={note} ranks={ranks} goal={goal} />
            {r.me && r.hours === 0 && (
              <Link href="/shifts" className="-mx-5 flex min-h-11 items-center px-5 font-medium text-accent active:opacity-60">
                Sign up for a shift to get on the board
              </Link>
            )}
            {r.me && r.hours > 0 && !note && !(goal > 0 && r.hours >= goal) && (
              <Link href="/shifts" className="-mx-5 flex min-h-11 items-center px-5 font-medium text-accent active:opacity-60">
                Sign up for a shift to move up
              </Link>
            )}
            {r.me && hidden && (
              <div className="flex min-h-11 items-center justify-between gap-3 text-ink-3">
                <span>Others see you as Someone</span>
                <button onClick={() => hide(false)} className="-mr-3 min-h-11 shrink-0 px-3 font-medium text-accent active:opacity-60">
                  Show me
                </button>
              </div>
            )}
          </div>
          ),
        )}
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
            <Row r={pinned} note={note} ranks={ranks} goal={goal} compact />
          </div>
        </div>
      )}
    </div>
  );
}

// The tab bar covers the bottom of the screen up to this height above the safe area (matches the pinned copy's bottom-[…+76px]).
const BOTTOM = 76;

function Row({ r, ranks, note, goal, compact }: { r: Line; ranks: boolean; note: string | null; goal: number; compact?: boolean }) {
  // The pinned copy keeps only the first extra line so it stays short over the tab bar.
  const progress = r.me && !compact ? goalLine(r.hours, goal) : null;
  return (
    <div className={cn("relative -mx-5 flex min-h-14 items-center justify-between px-5 min-[900px]:border-b min-[900px]:border-line", r.me && "bg-wash")}>
      <div className="flex min-w-0 items-center">
        {ranks && <span className="num w-12 shrink-0 font-medium text-ink-3 max-[259px]:w-8">{r.rank}</span>}
        <div className="min-w-0 py-2">
          <div className={cn("truncate", r.me && "font-medium")}>{r.label}</div>
          {r.me && note && <div className="num text-ink-2">{note}</div>}
          {progress && <div className="num text-ink-3">{progress}</div>}
        </div>
      </div>
      <span className="num shrink-0 pl-4 font-medium max-[259px]:pl-2">{fmtHoursMinutes(r.hours)}</span>
      {r.me && goal > 0 && r.hours > 0 && (
        <div role="img" aria-label={`${fmtHoursMinutes(r.hours)} of ${goal} hours`} className="absolute inset-x-5 bottom-0 h-1 overflow-hidden rounded-full bg-line">
          <div className="fill h-full bg-accent" style={{ transform: `scaleX(${goalShare(r.hours, goal)})` }} />
        </div>
      )}
    </div>
  );
}
