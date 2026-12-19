// How full a shift is, in the words every shift list uses: "6/15", or "Full" once nobody else gets a seat.
export function seats(s: { filled: number; capacity: number; waitlist?: number }): string {
  if (s.capacity > 0 && s.filled >= s.capacity) return s.waitlist ? `Full, ${s.waitlist} waiting` : "Full";
  return s.capacity > 0 ? `${s.filled}/${s.capacity}` : `${s.filled}`;
}

// The done toast for adding people: say so when some or all of them landed on the waitlist instead of a seat.
export function addedLabel(who: string[], title: string, waiting: number): string {
  const n = who.length;
  const base = `Added ${n === 1 ? who[0] : `${n} students`} to ${title}`;
  if (!waiting) return base;
  if (waiting === n) return `${base}, ${n === 1 ? "on the waitlist" : "all on the waitlist"} (full)`;
  return `${base}, ${waiting} on the waitlist (full)`;
}
