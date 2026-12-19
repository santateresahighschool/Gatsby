// The leaderboard's ranking, done once in one sorted pass on the server so the phone gets only the lines it draws:
// the top of the board, the viewer's own line wherever it falls, and the number that ties them to the rest.
// `more` marks a gap line: that many students sit between the cut-off top of the board and my line, and it has no name or hours.
export type Line = { id: string; label: string; rank: string; hours: number; me: boolean; more?: number };
export type Board = { lines: Line[]; chase: { place: number; gap: number } | null };
export type Boards = { viewerGrade: number | null; school: Board; grade: Board | null };
type Row = { id: string; name: string; grade: number | null; hours: number };

export const LIMIT = 50;
export const EMPTY_BOARD: Board = { lines: [], chase: null };
const key = (h: number) => Math.round(h * 10); // ties are by the tenth of an hour, the precision the app shows

// Competition ranking: ties share the best place, and everyone at 0.0 folds into one line. `chase` is the nearest person
// above the viewer (by those same tenths): the place to reach and the hours it takes. The database already sends display labels.
export function buildBoard(scoped: Row[], viewerId: string, limit = LIMIT): Board {
  const sorted = scoped.map((r) => ({ r, k: key(r.hours) })).sort((a, b) => b.k - a.k); // stable: the database's name order holds inside a tie
  const n = sorted.findIndex((x) => x.k === 0);
  const earned = n < 0 ? sorted : sorted.slice(0, n);
  const zeros = n < 0 ? [] : sorted.slice(n);
  const lines: Line[] = [];
  let chaseAt = -1; // start of the run just above the viewer's
  let runStart = 0;
  let prevStart = -1;
  for (let i = 0; i < earned.length; ) {
    let j = i + 1;
    while (j < earned.length && earned[j].k === earned[i].k) j++;
    for (let m = i; m < j; m++) {
      const me = earned[m].r.id === viewerId;
      if (me) chaseAt = prevStart;
      if (me && m > limit) lines.push({ id: "gap", label: "", rank: "", hours: 0, me: false, more: m - limit });
      if (m < limit || me) lines.push({ id: earned[m].r.id, label: me ? "You" : earned[m].r.name, rank: `${j - i > 1 ? "=" : ""}${i + 1}`, hours: earned[m].r.hours, me });
    }
    prevStart = i;
    runStart = i;
    i = j;
  }
  const mineZero = zeros.some((z) => z.r.id === viewerId);
  if (mineZero) chaseAt = earned.length ? runStart : -1;
  // A cut-off board has no honest end to hang the zero line on, so only the viewer's own zero line is kept.
  if (zeros.length && (earned.length <= limit || mineZero)) {
    if (mineZero && earned.length > limit) lines.push({ id: "gap", label: "", rank: "", hours: 0, me: false, more: earned.length - limit });
    if (zeros.length === 1) lines.push({ id: zeros[0].r.id, label: mineZero ? "You" : zeros[0].r.name, rank: String(earned.length + 1), hours: 0, me: mineZero });
    else lines.push({ id: "zeros", label: mineZero ? `You and ${zeros.length - 1} more` : `${zeros.length} students`, rank: `=${earned.length + 1}`, hours: 0, me: mineZero });
  }
  const mine = sorted.find((x) => x.r.id === viewerId);
  const above = mine && chaseAt >= 0 ? earned[chaseAt] : undefined;
  return { lines, chase: above && mine ? { place: chaseAt + 1, gap: above.r.hours - mine.r.hours } : null };
}

// Both scopes a phone can show: the whole school, and the viewer's own grade when they have one.
export function boardsOf(rows: Row[], viewerId: string): Boards {
  const viewerGrade = rows.find((r) => r.id === viewerId)?.grade ?? null;
  return {
    viewerGrade,
    school: buildBoard(rows, viewerId),
    grade: viewerGrade === null ? null : buildBoard(rows.filter((r) => r.grade === viewerGrade), viewerId),
  };
}
