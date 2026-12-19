// Per shift: how many were marked present, and how many still wait for Review. Phone agenda and desktop grid read the same numbers.
export type Tally = { done: number; review: number };

export function tallyByShift(signups: { shiftId: string; attendance: string }[]): Map<string, Tally> {
  const t = new Map<string, Tally>();
  for (const s of signups) {
    const v = t.get(s.shiftId) ?? { done: 0, review: 0 };
    if (s.attendance === "present") v.done++;
    else if (s.attendance === "review" || s.attendance === "missing_checkout") v.review++;
    t.set(s.shiftId, v);
  }
  return t;
}
