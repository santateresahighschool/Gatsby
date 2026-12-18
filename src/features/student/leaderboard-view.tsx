"use client";

import { useState } from "react";
import type { StudentWithHours } from "@/db";
import { cn } from "@/lib/cn";
import { useFlag, useSetting } from "@/features/settings/use-flags";
import { fmtHours } from "./fmt";
import { Header, Pills } from "./header";

export function LeaderboardView({ rows, viewerId }: { rows: StudentWithHours[]; viewerId: string }) {
  const viewer = rows.find((r) => r.id === viewerId) ?? { grade: null };
  const [pick, setScope] = useState<"grade" | "school">("grade");
  const gradeOnly = useSetting("feature.leaderboard") === "grade";
  const ranks = useFlag("ranks_to_students");
  const scope = gradeOnly ? "grade" : pick;
  const short = (n: string) => {
    const [first, last] = n.split(" ");
    return last ? `${first} ${last[0]}.` : first;
  };

  const scoped = scope === "grade" ? rows.filter((r) => r.grade === viewer.grade) : rows;
  // Competition ranking: ties share the best place, and everyone at 0.0 folds into one row.
  const key = (h: number) => Math.round(h * 10);
  const place = (h: number) => 1 + scoped.filter((r) => key(r.hours) > key(h)).length;
  const tied = (h: number) => scoped.filter((r) => key(r.hours) === key(h)).length > 1;
  const earned = scoped.filter((r) => key(r.hours) > 0);
  const zeros = scoped.filter((r) => key(r.hours) === 0);
  const list: { id: string; label: string; rank: string; hours: number; me: boolean }[] = earned.map((r) => ({
    id: r.id,
    label: r.id === viewerId ? "You" : short(r.name),
    rank: `${tied(r.hours) ? "=" : ""}${place(r.hours)}`,
    hours: r.hours,
    me: r.id === viewerId,
  }));
  if (zeros.length === 1) {
    const r = zeros[0];
    list.push({ id: r.id, label: r.id === viewerId ? "You" : short(r.name), rank: String(earned.length + 1), hours: 0, me: r.id === viewerId });
  } else if (zeros.length > 1) {
    const me = zeros.some((r) => r.id === viewerId);
    list.push({ id: "zeros", label: me ? `You and ${zeros.length - 1} more` : `${zeros.length} students`, rank: `=${earned.length + 1}`, hours: 0, me });
  }
  return (
    <>
      <Header title="Leaderboard" />
      <Pills
        value={scope}
        onChange={setScope}
        items={[
          { id: "grade", label: `Grade ${viewer.grade}` },
          ...(gradeOnly ? [] : [{ id: "school" as const, label: "School" }]),
        ]}
      />
      <div className="px-5 pt-2">
        {list.length === 0 && <p className="pt-4 text-ink-2">No one yet.</p>}
        {list.map((r) => (
          <div key={r.id} className={cn("-mx-5 flex min-h-14 items-center justify-between px-5", r.me && "bg-wash")}>
            <div className="flex items-center">
              {ranks && <span className="num w-12 font-medium text-ink-3">{r.rank}</span>}
              <span className={cn(r.me && "font-medium")}>{r.label}</span>
            </div>
            <span className="num font-medium">{fmtHours(r.hours)}</span>
          </div>
        ))}
      </div>
    </>
  );
}
