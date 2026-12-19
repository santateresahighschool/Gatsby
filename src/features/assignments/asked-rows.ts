// Which asks the Shifts tab shows in full: two cards at most, a one-line "said no" row where the student just declined, and the rest behind "+N more".
export type AskRow = { id: string; answer: string };
export type Shown = { id: string; kind: "card" | "line" };

export function layout(rows: AskRow[], o: { touched: Set<string>; reopened: Set<string>; expanded: boolean; cap?: number }): { shown: Shown[]; more: number } {
  const cap = o.cap ?? 2;
  const shown: Shown[] = [];
  let cards = 0;
  let more = 0;
  for (const r of rows) {
    const said = r.answer === "no" && !o.reopened.has(r.id);
    const seen = o.expanded || o.touched.has(r.id);
    if (said) {
      if (seen) shown.push({ id: r.id, kind: "line" });
      else more++;
    } else if (seen || cards < cap) {
      shown.push({ id: r.id, kind: "card" });
      cards++;
    } else more++;
  }
  return { shown, more };
}
