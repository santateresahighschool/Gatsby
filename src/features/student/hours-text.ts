// Reading and writing hour amounts as text. Pure, so the test runner loads it without the app's path aliases.

// 12.5 -> "12 h 30 m", 2 -> "2 h", 0.25 -> "15 m".
export function fmtHoursMinutes(n: number) {
  const total = Math.round(n * 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} m`;
  return m === 0 ? `${h} h` : `${h} h ${m} m`;
}

// The whole hours and leftover minutes of an amount, for a headline that sets the units small.
export function hoursParts(n: number) {
  const total = Math.round(n * 60);
  return { h: Math.floor(total / 60), m: total % 60 };
}

// What a student types for hours: "1.5", "1,5" (decimal comma), "1:30", "1h30", "1 h 30 m", "90m". A bare whole number over 24, up to 600, is minutes ("45"). Returns null when it is not a positive amount.
export function parseHours(text: string): number | null {
  const s = text.trim().toLowerCase().replace(/\s+/g, "").replace(/^(\d+),(\d+)$/, "$1.$2");
  let n: number;
  let m: RegExpMatchArray | null;
  if ((m = s.match(/^(\d{1,2}):(\d{1,2})$/))) n = Number(m[1]) + Number(m[2]) / 60;
  else if ((m = s.match(/^(\d+(?:\.\d+)?)h(?:ours?|rs?)?(?:(\d+)m?(?:in(?:utes?)?)?)?$/))) n = Number(m[1]) + Number(m[2] ?? 0) / 60;
  else if ((m = s.match(/^(\d+)m(?:in(?:utes?)?)?$/))) n = Number(m[1]) / 60;
  else if (/^\d+$/.test(s) && Number(s) > 24 && Number(s) <= 600) n = Number(s) / 60;
  else if (/^\d*\.?\d+$/.test(s)) n = Number(s);
  else return null;
  return n > 0 && n <= 24 ? Math.round(n * 100) / 100 : null;
}

// The line under the progress bar: what is left, and how much of it booked shifts already cover. Booked is the length of confirmed upcoming shifts.
export function goalLines(total: number, goal: number, booked: number): string[] {
  if (goal <= 0) return [];
  if (total >= goal) return ["Goal reached"];
  const left = goal - total;
  if (booked <= 0) return [`${fmtHoursMinutes(left)} to go`];
  const gap = left - booked;
  return [`${fmtHoursMinutes(left)} to go`, gap > 0 ? `${fmtHoursMinutes(booked)} booked, ${fmtHoursMinutes(gap)} still to find` : `${fmtHoursMinutes(booked)} booked, enough to reach your goal`];
}

// Why a row is still Waiting: a shift in progress is counting, a request goes to the teacher, a shift with a check-out is being counted, a shift without one has no check-out.
export function waitingLabel(it: { asked?: boolean; live?: boolean; hours: number | null }) {
  return it.live ? "Checked in, counting" : it.asked ? "Sent to your teacher" : it.hours === null ? "No check-out" : "Being counted";
}

// Whether Hours offers the next open shift when nothing is booked: any student still short of the goal, or with nothing yet.
export const wantsNextOpen = (total: number, goal: number) => total === 0 || total < goal;

// What the Hours field says back under it: the amount as understood, or how to fix it. Nothing while it is empty.
export function hoursHint(text: string) {
  if (!text.trim()) return null;
  const h = parseHours(text);
  return h ? fmtHoursMinutes(h) : "Use a number like 1.5, up to 24";
}
