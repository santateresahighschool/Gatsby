// Plain facts about a shift for the phone: who it is for and what it pays.
// No alias imports, so Node's test runner can load this file.

type Gated = { id: string; grades?: number[] };

// A student sees shifts open to their grade, plus any they already hold. No grade on file or no limit on the shift means everyone.
export function forGrade<T extends Gated>(shifts: T[], grade: number | null, held: Set<string> | Record<string, unknown> = {}): T[] {
  const has = (id: string) => (held instanceof Set ? held.has(id) : Object.hasOwn(held, id));
  return shifts.filter((s) => !s.grades?.length || grade === null || s.grades.includes(grade) || has(s.id));
}

// How many shifts forGrade leaves out, so the list can say they exist instead of looking empty.
export function hiddenByGrade<T extends Gated>(shifts: T[], grade: number | null, held: Set<string> | Record<string, unknown> = {}): number {
  return shifts.length - forGrade(shifts, grade, held).length;
}

// Shifts up to the cutoff date, plus any the student holds, so a signup never drops out of sight.
export function withinHorizon<T extends { id: string; date: string }>(shifts: T[], cutoff: string, held: Record<string, unknown> = {}): T[] {
  return shifts.filter((s) => s.date <= cutoff || Object.hasOwn(held, s.id));
}

// "Earns 2 h" when the hours are fixed; otherwise the scan decides.
export function earnsLine(rule: "fixed" | "actual", hours?: number): string {
  if (rule === "fixed" && hours && hours > 0) return `Earns ${+hours.toFixed(2)} h`;
  return "Earns hours for the time you scan in";
}
