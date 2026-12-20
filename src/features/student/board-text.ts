// The line under my row: the gap to the next place up, with no classmate named. Past this many hours it stops being a goal and starts being a wall.
const FAR = 10;

export function catchUpLine(gap: number, place: number): string | null {
  if (!(gap > 0) || gap > FAR) return null;
  return `${(Math.round(gap * 10) / 10).toFixed(1)} h to reach place ${place}`;
}

// The line for the leader, who has no one to catch: how far ahead they are, or that first place is shared. Names no one.
export function leadLine(rank: string, hours: number, below: number | undefined): string | null {
  if (!(hours > 0)) return null;
  if (rank === "=1") return "Tied for first";
  if (rank !== "1" || below === undefined) return null;
  const gap = Math.round((hours - below) * 10) / 10;
  return gap > 0 ? `You lead by ${gap.toFixed(1)} h` : null;
}

// How far through the term goal I am, in words next to the thin bar.
export function goalLine(hours: number, goal: number): string | null {
  if (!(goal > 0) || !(hours > 0)) return null;
  if (hours >= goal) return "Goal reached";
  return `${(Math.round(hours * 10) / 10).toFixed(1)} of ${+goal.toFixed(1)} h`;
}
