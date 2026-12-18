"use client";

import { useState } from "react";
import type { StudentWithHours } from "@/db";
import { cn } from "@/lib/cn";
import { hours } from "@/lib/time";
import { useFlag, useSetting } from "@/features/settings/use-flags";
import { Header, Pills } from "./header";

export function LeaderboardView({ rows, viewerId }: { rows: StudentWithHours[]; viewerId: string }) {
  const viewer = rows.find((r) => r.id === viewerId) ?? { grade: null };
  const [pick, setScope] = useState<"grade" | "school">("grade");
  const gradeOnly = useSetting("feature.leaderboard") === "grade";
  const ranks = useFlag("ranks_to_students");
  const scope = gradeOnly ? "grade" : pick;
  const list = (scope === "grade" ? rows.filter((r) => r.grade === viewer.grade) : rows).map((r, i) => ({ ...r, place: i + 1 }));
  const short = (n: string) => {
    const [first, last] = n.split(" ");
    return last ? `${first} ${last[0]}.` : first;
  };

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
        {list.map((r) => (
          <div
            key={r.id}
            className={cn("-mx-5 flex min-h-14 items-center justify-between px-5", r.id === viewerId && "bg-wash")}
          >
            <div className="flex items-center">
              {ranks && <span className="num w-9 text-ink-3 font-medium">{r.place}</span>}
              <span className={cn(r.id === viewerId && "font-medium")}>{r.id === viewerId ? "You" : short(r.name)}</span>
            </div>
            <span className="num font-medium">{hours(r.hours)}</span>
          </div>
        ))}
      </div>
    </>
  );
}
