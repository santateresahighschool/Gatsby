// The line under my row: the gap to the next place up, with no classmate named. Past this many hours it stops being a goal and starts being a wall.
const FAR = 10;

export function catchUpLine(gap: number, place: number): string | null {
  if (!(gap > 0) || gap > FAR) return null;
  return `${(Math.round(gap * 10) / 10).toFixed(1)} h to reach place ${place}`;
}
