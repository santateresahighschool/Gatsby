import type { AssignAnswer } from "@/db/types";

// "2 yes, 1 maybe, 5 waiting", only the answers somebody gave.
export function tally(rows: { answer: AssignAnswer }[]): string {
  const n = (a: AssignAnswer) => rows.filter((r) => r.answer === a).length;
  return ([["yes", "yes"], ["maybe", "maybe"], ["pending", "waiting"], ["no", "no"]] as const)
    .filter(([a]) => n(a) > 0)
    .map(([a, w]) => `${n(a)} ${w}`)
    .join(", ");
}
