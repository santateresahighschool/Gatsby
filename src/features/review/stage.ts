import type { SignupRow } from "@/db/types";

export type Decision = "present" | "absent";

export const missing = (r: Pick<SignupRow, "attendance">) => r.attendance === "missing_checkout";
export const FLAG = { auto_closed: "Auto-closed", poster: "Poster code" } as const;

// What the grid shows before the teacher touches a chip: clean rows lean present, a missing check-out leans absent,
// and a flagged row has no lean, so the teacher has to pick it.
export const fallback = (r: Pick<SignupRow, "flag" | "attendance">): Decision | undefined =>
  r.flag ? undefined : missing(r) ? "absent" : "present";

// Confirming sends two batches (present, absent), each claimed by its own id. The second id is the request id with its last
// hex digit flipped, so a replay after the network dropped sends the very same two ids and the server skips work it already did; a fresh Retry from the sheet gets new ids and is safe because rows already marked come back as no change.
export function pairId(id: string): string {
  const last = id.slice(-1);
  const n = Number.parseInt(last, 16);
  return Number.isNaN(n) ? id : id.slice(0, -1) + (n ^ 1).toString(16);
}

// Staged hours changes that go to the ledger together: rows being marked present that share a change and a reason make one call.
// A student with two tweaked shifts lands in two calls, since one call credits each student once.
export function groupTweaks(rows: { id: string; studentId: string }[], tweaks: Record<string, { delta: number; reason: string }>, present: string[]) {
  const groups: { delta: number; reason: string; who: string[] }[] = [];
  for (const r of rows) {
    const t = tweaks[r.id];
    if (!t || !present.includes(r.id)) continue;
    const g = groups.find((g) => g.delta === t.delta && g.reason === t.reason && !g.who.includes(r.studentId));
    if (g) g.who.push(r.studentId);
    else groups.push({ ...t, who: [r.studentId] });
  }
  return groups;
}

export function tally<R extends { id: string }>(rows: R[], pick: (r: R) => Decision | undefined, hoursOf: (r: R) => number) {
  let present = 0;
  let absent = 0;
  let hours = 0;
  for (const r of rows) {
    const d = pick(r);
    if (d === "present") {
      present++;
      hours += hoursOf(r);
    } else if (d === "absent") absent++;
  }
  return { present, absent, hours: Math.round(hours * 100) / 100 };
}
