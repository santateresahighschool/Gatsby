import type { HoursEntry } from "@/db/types";

export type TermStart = { name: string; starts_on: string };
export type EarlierTerm = { name: string; rows: HoursEntry[] };

// The hours total counts this term only, so ledger rows from before it start are split off and grouped under the term they fall in, newest term first.
export function splitLedger(
  rows: HoursEntry[],
  terms: TermStart[],
  termStart: string | null,
): { current: HoursEntry[]; earlier: EarlierTerm[] } {
  if (!termStart) return { current: rows, earlier: [] };
  const sorted = [...terms].sort((a, b) =>
    a.starts_on.localeCompare(b.starts_on),
  );
  const current = rows.filter((e) => e.date >= termStart);
  const groups = new Map<string, EarlierTerm>();
  for (const e of rows.filter((x) => x.date < termStart)) {
    const t = sorted.filter((x) => x.starts_on <= e.date).at(-1);
    const name = t?.name ?? "Earlier";
    const g = groups.get(name) ?? { name, rows: [] };
    g.rows.push(e);
    groups.set(name, g);
  }
  const start = (g: EarlierTerm) =>
    sorted.find((t) => t.name === g.name)?.starts_on ?? "";
  return {
    current,
    earlier: [...groups.values()].sort((a, b) =>
      start(b).localeCompare(start(a)),
    ),
  };
}
