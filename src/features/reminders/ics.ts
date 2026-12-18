// Calendar files and links for a shift. Times go out as UTC instants, so every
// calendar shows them correctly in the school's zone whatever the phone's setting.

export const SCHOOL_TZ = "America/Los_Angeles";

export type CalendarShift = {
  uid: string;
  title: string;
  location?: string;
  startsAt: Date;
  endsAt: Date;
};

function offsetMinutes(at: Date, tz: string) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    })
      .formatToParts(at)
      .map((x) => [x.type, Number(x.value)]),
  );
  return (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - at.getTime()) / 60000;
}

// School wall time ("2026-12-18", "15:00") to the instant it names in the zone.
export function zonedToDate(date: string, time: string, tz = SCHOOL_TZ) {
  const [y, mo, d] = date.split("-").map(Number);
  const [h, mi] = time.split(":").map(Number);
  const wall = Date.UTC(y, mo - 1, d, h, mi);
  let guess = wall - offsetMinutes(new Date(wall), tz) * 60000;
  guess = wall - offsetMinutes(new Date(guess), tz) * 60000;
  return new Date(guess);
}

const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

const escapeText = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

// RFC 5545 lines are at most 75 octets; continuation lines start with one space.
function fold(line: string) {
  const out: string[] = [];
  let cur = "";
  let bytes = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (bytes + n > (out.length === 0 ? 75 : 74)) {
      out.push(cur);
      cur = "";
      bytes = 0;
    }
    cur += ch;
    bytes += n;
  }
  out.push(cur);
  return out.join("\r\n ");
}

export function buildIcs(s: CalendarShift, now = new Date()) {
  const alarm = (trigger: string, text: string) => [
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeText(text)}`,
    `TRIGGER:${trigger}`,
    "END:VALARM",
  ];
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Gatsby//Shifts//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${s.uid}@gatsby`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(s.startsAt)}`,
    `DTEND:${stamp(s.endsAt)}`,
    `SUMMARY:${escapeText(s.title)}`,
    ...(s.location ? [`LOCATION:${escapeText(s.location)}`] : []),
    ...alarm("-P1D", `${s.title} tomorrow`),
    ...alarm("-PT2H", `${s.title} in 2 hours`),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}

export function googleCalendarUrl(s: CalendarShift) {
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: s.title,
    dates: `${stamp(s.startsAt)}/${stamp(s.endsAt)}`,
    ctz: SCHOOL_TZ,
  });
  if (s.location) q.set("location", s.location);
  return `https://calendar.google.com/calendar/render?${q}`;
}
