// How much of the term goal an hour total covers, from 0 to 1, for the thin bar under my row.
export function goalShare(hours: number, goal: number): number {
  return goal > 0 && hours > 0 ? Math.min(1, hours / goal) : 0;
}
