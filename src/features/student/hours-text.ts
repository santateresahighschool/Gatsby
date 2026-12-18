// Reading and writing hour amounts as text. Pure, so the test runner loads it without the app's path aliases.

// 12.5 -> "12 h 30 m", 2 -> "2 h", 0.25 -> "15 m".
export function fmtHoursMinutes(n: number) {
  const total = Math.round(n * 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} m`;
  return m === 0 ? `${h} h` : `${h} h ${m} m`;
}

// What a student types for hours: "1.5", "1,5" (decimal comma), "1:30", "1h30", "1 h 30 m", "90m". Returns null when it is not a positive amount.
export function parseHours(text: string): number | null {
  const s = text.trim().toLowerCase().replace(/\s+/g, "").replace(/^(\d+),(\d+)$/, "$1.$2");
  let n: number;
  let m: RegExpMatchArray | null;
  if ((m = s.match(/^(\d{1,2}):(\d{1,2})$/))) n = Number(m[1]) + Number(m[2]) / 60;
  else if ((m = s.match(/^(\d+(?:\.\d+)?)h(?:ours?|rs?)?(?:(\d+)m?(?:in(?:utes?)?)?)?$/))) n = Number(m[1]) + Number(m[2] ?? 0) / 60;
  else if ((m = s.match(/^(\d+)m(?:in(?:utes?)?)?$/))) n = Number(m[1]) / 60;
  else if (/^\d*\.?\d+$/.test(s)) n = Number(s);
  else return null;
  return n > 0 && n <= 24 ? Math.round(n * 100) / 100 : null;
}
