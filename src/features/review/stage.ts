import type { SignupRow } from "@/db/types";

export type Decision = "present" | "absent";

export const missing = (r: Pick<SignupRow, "attendance">) => r.attendance === "missing_checkout";
// Plain words for why a row needs a look; they sit in a chip next to the time range and never replace it.
export const FLAG = { auto_closed: "Closed by the system", poster: "Poster code scan" } as const;

// What marking the row present credits, worked the way the server does it (_credit_signup): a fixed shift pays its own hours, and an actual one
// pays check-in to check-out held inside the shift, with a missing check-out running to the shift's end. A credit already on the row wins.
const mins = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};
export function creditOf(r: {
  credit?: number;
  checkedIn?: string;
  checkedOut?: string;
  shift: { start: string; end: string; creditRule: "fixed" | "actual"; fixedHours?: number };
}) {
  if (r.credit !== undefined) return r.credit;
  const s = r.shift;
  if (s.creditRule === "fixed") return s.fixedHours ?? 0;
  const from = Math.max(r.checkedIn ? mins(r.checkedIn) : mins(s.start), mins(s.start));
  const to = Math.min(r.checkedOut ? mins(r.checkedOut) : mins(s.end), mins(s.end));
  return Math.max(0, Math.round(((to - from) / 60) * 100) / 100);
}

// What the grid shows before the teacher touches a chip: clean rows lean present, a missing check-out leans absent,
// and a flagged row has no lean, so the teacher has to pick it.
export const fallback = (r: Pick<SignupRow, "flag" | "attendance">): Decision | undefined =>
  r.flag ? undefined : missing(r) ? "absent" : "present";

// The open rows the grid would lean present on (no flag, a check-out on file), which "Mark clean rows present" stages in one tap.
// Flagged and missing-checkout rows are never in it: those are the ones a teacher has to look at.
export const cleanOpen = <R extends Pick<SignupRow, "flag" | "attendance">>(rows: R[], pick: (r: R) => Decision | undefined) =>
  rows.filter((r) => !pick(r) && fallback(r) === "present");

// A row the server refused, with its own reason; the toast names who and why so the teacher knows what to fix.
export type Skipped = { id: string; reason: string };
const WHY: Record<string, string> = { shift_not_started: "the shift has not started", shift_cancelled: "the shift was cancelled", not_a_teacher: "admins only" };
export const skipWhy = (reason: string) => WHY[reason] ?? "the server said no";
export function skipLine(rows: { id: string; student: { name: string } }[], skipped: Skipped[]) {
  const who = skipped.map((s) => ({ name: rows.find((r) => r.id === s.id)?.student.name ?? "A student", why: skipWhy(s.reason) }));
  const shown = who.slice(0, 3).map((w) => `${w.name} (${w.why})`);
  const more = who.length - shown.length;
  return `Not saved, still in Review: ${shown.join(", ")}${more > 0 ? ` and ${more} more` : ""}.`;
}

// Marks and hours changes survive leaving Review mid-way: they sit in sessionStorage for the tab, and only rows still in the queue come back.
export const packMarks = (staged: Record<string, Decision>, tweaks: Record<string, unknown>) => JSON.stringify({ staged, tweaks });
export function unpackMarks<T extends { delta: number; reason: string }>(raw: string | null, ids: string[]) {
  let v: { staged?: Record<string, unknown>; tweaks?: Record<string, unknown> } | null = null;
  try {
    v = raw ? JSON.parse(raw) : null;
  } catch {}
  if (!v || typeof v !== "object") return undefined;
  const open = new Set(ids);
  const staged: Record<string, Decision> = {};
  const tweaks: Record<string, T> = {};
  for (const [id, d] of Object.entries(v.staged ?? {})) if (open.has(id) && (d === "present" || d === "absent")) staged[id] = d;
  for (const [id, t] of Object.entries(v.tweaks ?? {})) {
    const x = t as T | null;
    if (staged[id] && x && typeof x.delta === "number" && typeof x.reason === "string") tweaks[id] = x;
  }
  return Object.keys(staged).length ? { staged, tweaks } : undefined;
}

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

// The List cursor after a mark: the next row still open below it, else the first open one above, else it stays put.
export const nextOpen = (ids: string[], open: (id: string) => boolean, from: string) => {
  const i = ids.indexOf(from);
  return [...ids.slice(i + 1), ...ids.slice(0, Math.max(i, 0))].find(open) ?? from;
};

// What Confirm says when it cannot go yet, so a key press that does nothing still answers.
export const openLine = (n: number) => (n === 1 ? "1 row still needs present or absent." : `${n} rows still need present or absent.`);
