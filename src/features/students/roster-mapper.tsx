"use client";

// The first rows of the file with a field picker over each column (ADR 0067). Columns that are empty all the way down are hidden.

import { cn } from "@/lib/cn";
import type { Mapped } from "./roster-parse";

const OPTIONS: { value: Exclude<Mapped, null>; label: string }[] = [
  { value: "name", label: "Full name" },
  { value: "first", label: "First name" },
  { value: "last", label: "Last name" },
  { value: "email", label: "Email" },
  { value: "grade", label: "Grade" },
  { value: "hours", label: "Hours" },
];
const SHOWN = 4;

export function RosterMapper({ head, body, map, staff, onPick }: { head: string[] | null; body: string[][]; map: Mapped[]; staff?: boolean; onPick: (col: number, f: Mapped) => void }) {
  const cols = map.map((_, c) => c).filter((c) => (head?.[c] ?? "") !== "" || body.some((r) => r[c]));
  return (
    <div className="overflow-x-auto rounded-sheet border border-line">
      <div role="table" aria-label="Columns in your file" className="grid w-max min-w-full gap-x-4 px-3 py-2" style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(144px, 1fr))` }}>
        {cols.map((c) => (
          <div role="columnheader" key={c} className="flex min-w-0 flex-col gap-1 pb-2">
            <select
              value={map[c] ?? ""}
              onChange={(e) => onPick(c, (e.target.value || null) as Mapped)}
              aria-label={`Field for ${head?.[c] || `column ${c + 1}`}`}
              className={cn(
                "h-7 w-full rounded-control border border-line bg-bg px-1.5 text-[13px] outline-none focus:border-accent max-[899px]:h-11 max-[899px]:text-[16px]",
                map[c] === null ? "text-ink-3" : "text-ink",
              )}
            >
              <option value="">Skip</option>
              {OPTIONS.filter((o) => !staff || o.value !== "grade").map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <span className="truncate text-[12px] text-ink-3">{head?.[c] || " "}</span>
          </div>
        ))}
        {body.slice(0, SHOWN).map((r, i) =>
          cols.map((c) => (
            <span role="cell" key={`${i}:${c}`} className={cn("truncate border-t border-line/60 py-1.5 text-[13px]", map[c] === null ? "text-ink-3" : "text-ink-2")}>
              {r[c] || " "}
            </span>
          )),
        )}
      </div>
    </div>
  );
}
