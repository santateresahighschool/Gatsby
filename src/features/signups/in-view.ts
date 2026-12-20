import type { SignupRow } from "@/db/types";

// Upcoming keeps a shift for this many days after it ends while somebody on it is still unmarked, so the no-show sweep stays one tap away.
export const REST_DAYS = 3;

// Shifts that ended on or after `since` with a confirmed student nobody has marked yet.
export function unmarkedShifts(rows: SignupRow[], since: string, over: (date: string, end: string) => boolean): Set<string> {
  const keep = new Set<string>();
  for (const r of rows) {
    if (r.slot === "confirmed" && r.attendance === "signed_up" && r.shift.date >= since && over(r.shift.date, r.shift.end)) keep.add(r.shiftId);
  }
  return keep;
}

export function inView(view: string, r: SignupRow, over: (date: string, end: string) => boolean, keep: ReadonlySet<string>) {
  if (view === "upcoming") return !over(r.shift.date, r.shift.end) || keep.has(r.shiftId);
  if (view === "attention") return r.attendance === "review" || r.attendance === "missing_checkout" || r.slot === "waitlist";
  if (view === "missing") return r.attendance === "missing_checkout";
  return true;
}
