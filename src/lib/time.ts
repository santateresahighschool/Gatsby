// Dates are school-local wall time ("2026-12-18", "15:00"), so rendering never depends on a viewer's timezone.
// The zone is always the school row's `timezone`: server code reads it from the school, client code from useSchoolClock().
export function local(at: Date | string | number, tz: string) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
      .formatToParts(new Date(at))
      .map((x) => [x.type, x.value]),
  );
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

// The absolute moment a school-local wall time ("2026-12-18", "15:00") happens in the school's zone, as an ISO string. Two passes settle the zone's offset, DST days included.
export function instant(date: string, time: string, tz: string) {
  const [y, m, d] = date.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  const want = Date.UTC(y, m - 1, d, h, mi);
  let t = want;
  for (let i = 0; i < 2; i++) {
    const l = local(t, tz);
    const [ly, lm, ld] = l.date.split("-").map(Number);
    const [lh, lmi] = l.time.split(":").map(Number);
    t += want - Date.UTC(ly, lm - 1, ld, lh, lmi);
  }
  return new Date(t).toISOString();
}

// The school clock right now, read fresh on every call.
export function nowIn(tz: string) {
  return local(Date.now(), tz);
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function parts(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return { y, m, d, dow: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
}

export function dayShort(date: string) {
  const { m, d, dow } = parts(date);
  return `${DAYS[dow]} ${MONTHS[m - 1]} ${d}`;
}

export function dayLabel(date: string, tz: string) {
  return date === nowIn(tz).date ? `Today, ${dayShort(date)}` : dayShort(date);
}

export function weekdayShort(date: string) {
  return DAYS[parts(date).dow];
}

export function dayOfMonth(date: string) {
  return parts(date).d;
}

export function addDays(date: string, n: number) {
  const { y, m, d } = parts(date);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export function weekStart(date: string) {
  const dow = parts(date).dow;
  return addDays(date, dow === 0 ? -6 : 1 - dow);
}

export function minutes(t: string) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

export function clock(t: string, meridian = false) {
  const [h, m] = t.split(":").map(Number);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")}${meridian ? (h < 12 ? " AM" : " PM") : ""}`;
}

export function range(start: string, end: string) {
  const sameHalf = minutes(start) < 720 === minutes(end) < 720;
  return sameHalf ? `${clock(start)} – ${clock(end, true)}` : `${clock(start, true)} – ${clock(end, true)}`;
}

export function hours(n: number) {
  return Number.isInteger(n) ? `${n}.0` : String(Math.round(n * 100) / 100);
}

export function duration(start: string, end: string) {
  return (minutes(end) - minutes(start)) / 60;
}

export function isPast(date: string, end: string, tz: string) {
  const now = nowIn(tz);
  return date < now.date || (date === now.date && end <= now.time);
}

export function isLive(date: string, start: string, end: string, tz: string) {
  const now = nowIn(tz);
  return date === now.date && start <= now.time && now.time < end;
}
