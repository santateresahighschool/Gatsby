import type { SignupRow } from "@/db/types";

// The database moves the next waitlisted students up when a seat opens; these put the same move on screen once it says who.
export function moveUp(rows: SignupRow[], ids: string[]): SignupRow[] {
  if (!ids.length) return rows;
  const up = new Set(ids);
  return rows.map((r) => (up.has(r.id) && r.slot === "waitlist" ? { ...r, slot: "confirmed", waitlistPosition: undefined } : r));
}

export function movedUpText(rows: SignupRow[], ids: string[]): string | null {
  const up = new Set(ids);
  const names = rows.filter((r) => up.has(r.id) && r.slot === "waitlist").map((r) => r.student.name);
  if (!names.length) return null;
  if (names.length === 1) return `${names[0]} moved up from the waitlist`;
  if (names.length === 2) return `${names[0]} and ${names[1]} moved up from the waitlist`;
  return `${names.length} students moved up from the waitlist`;
}
