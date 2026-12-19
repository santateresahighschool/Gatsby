import type { ShiftWithCounts } from "@/db/types";
// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { minutes } from "../../lib/time.ts";

export type Placed = { shift: ShiftWithCounts; lane: number; lanes: number };

// Overlapping shifts split the column into side-by-side lanes.
export function layout(day: ShiftWithCounts[]): Placed[] {
  const out: Placed[] = [];
  let group: { shift: ShiftWithCounts; lane: number }[] = [];
  let groupEnd = 0;
  const flush = () => {
    const lanes = Math.max(0, ...group.map((g) => g.lane + 1));
    group.forEach((g) => out.push({ ...g, lanes }));
    group = [];
  };
  for (const shift of day) {
    const s = minutes(shift.start);
    if (group.length && s >= groupEnd) flush();
    const taken = new Set(group.filter((g) => minutes(g.shift.end) > s).map((g) => g.lane));
    let lane = 0;
    while (taken.has(lane)) lane++;
    group.push({ shift, lane });
    groupEnd = Math.max(groupEnd, minutes(shift.end));
  }
  flush();
  return out;
}
