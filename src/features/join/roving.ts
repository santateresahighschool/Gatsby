// Arrow-key moves for a radio group: one option is the Tab stop and the arrows move and pick, as a screen reader and a keyboard user expect.

// The option Tab lands on: the picked one, or the first when none is picked.
export function tabStop(picked: number, count: number): number {
  return picked >= 0 && picked < count ? picked : 0;
}

// Where an arrow key goes from option `at`, wrapping at the ends; null for any other key.
export function arrowTarget(key: string, at: number, count: number): number | null {
  if (count < 1) return null;
  if (key === "ArrowRight" || key === "ArrowDown") return (at + 1) % count;
  if (key === "ArrowLeft" || key === "ArrowUp") return (at - 1 + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}
