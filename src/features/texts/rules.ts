export const SCHOOL_TZ = "America/Los_Angeles";
export const PREFIX = "Gatsby:";
export const MAX_BODY = 160;
// Sends open at 8:00 and stop before 21:00 school time.
export const OPEN_HOUR = 8;
export const CLOSE_HOUR = 21;

const URL_LIKE = /(https?:|www\.|\b[a-z0-9-]+\.(?:com|org|net|edu|gov|us|io|app|co|ly|me|dev)\b|\/\/)/i;

export const hasUrl = (text: string) => URL_LIKE.test(text);

// Every text starts "Gatsby:". Adding it twice is a no-op.
export function withPrefix(body: string) {
  const t = body.trim();
  return t.startsWith(PREFIX) ? t : `${PREFIX} ${t}`;
}

// The one gate every outgoing body passes: prefixed, link-free, one SMS segment.
export function textBody(body: string) {
  const full = withPrefix(body);
  if (hasUrl(full)) throw new Error("text_has_url");
  if (full.length > MAX_BODY) throw new Error("text_too_long");
  return full;
}

export type Zoned = { y: number; mo: number; d: number; h: number; mi: number };

export function zoned(at: Date, tz: string = SCHOOL_TZ): Zoned {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
      .formatToParts(at)
      .map((x) => [x.type, Number(x.value)]),
  );
  return { y: p.year, mo: p.month, d: p.day, h: p.hour, mi: p.minute };
}

const wall = (z: Zoned) => Date.UTC(z.y, z.mo - 1, z.d, z.h, z.mi);

// The instant when a school-local wall clock reads y-mo-d h:mi. Month and day may overflow (day + 1 works).
export function zonedToUtc(y: number, mo: number, d: number, h: number, mi: number, tz: string = SCHOOL_TZ): Date {
  const want = Date.UTC(y, mo - 1, d, h, mi);
  let guess = want;
  for (let i = 0; i < 2; i++) guess = want - (wall(zoned(new Date(guess), tz)) - guess);
  return new Date(guess);
}

export function inSendWindow(at: Date, tz: string = SCHOOL_TZ) {
  const { h } = zoned(at, tz);
  return h >= OPEN_HOUR && h < CLOSE_HOUR;
}

// Quiet hours: a text due outside 8 am to 9 pm waits for the next 8 am.
export function nextSendTime(at: Date, tz: string = SCHOOL_TZ): Date {
  if (inSendWindow(at, tz)) return at;
  const z = zoned(at, tz);
  return zonedToUtc(z.y, z.mo, z.d + (z.h >= CLOSE_HOUR ? 1 : 0), OPEN_HOUR, 0, tz);
}
