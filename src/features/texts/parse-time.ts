// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { SCHOOL_TZ, zoned, zonedToUtc } from "./rules.ts";

export type LeaveContext = { now: Date; checkedInAt: Date; endsAt: Date; tz?: string };
export type Leave = { ok: true; at: Date } | { ok: false; reason: "unparsed" | "out_of_range" };

const MIN = 60_000;
const WORDS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5 };
const FILLER = /^(?:(?:i|we)\s+)?(?:(?:left|leave|got out|got home|checked out|out)\s+)?(?:(?:at|around|about|like|approximately|approx\.?|~)\s+)*/;

// "just now", "an hour ago", "30 min ago", "half an hour ago", "an hour and a half ago". Minutes before now, or null.
function ago(t: string): number | null {
  if (/^(?:just\s+now|right\s+now|now|just\s+left|a\s+(?:moment|second|few\s+seconds)\s+ago)$/.test(t)) return 0;
  const m = t.match(/^(.+?)\s+ago$/);
  if (!m) return null;
  const q = m[1];
  if (/^half\s+(?:an?\s+)?hour$/.test(q)) return 30;
  if (/^(?:an?|one)\s+hour\s+and\s+(?:a\s+)?half$/.test(q)) return 90;
  const u = q.match(/^(\d+(?:\.\d+)?|an?|one|two|three|four|five)\s*(h|hr|hrs|hour|hours|m|min|mins|minute|minutes)$/);
  if (!u) return null;
  const n = WORDS[u[1]] ?? Number(u[1]);
  return Math.round(n * (u[2].startsWith("h") ? 60 : 1));
}

// "4:30", "430pm", "4:30 pm", "4pm", "16:30". Without am or pm both readings are tried by the caller.
function clock(t: string): { h: number; mi: number; mer: "am" | "pm" | null } | null {
  const m = t.match(/^(\d{1,2})(?::?(\d{2}))?\s*(?:([ap])\.?m?\.?)?$/);
  if (!m) return null;
  const h = Number(m[1]);
  const mi = m[2] ? Number(m[2]) : 0;
  const mer = m[3] ? (m[3] === "a" ? "am" : "pm") : null;
  if (mi > 59 || h > 23 || (mer && (h < 1 || h > 12))) return null;
  return { h, mi, mer };
}

// Reads a student's reply to "when did you leave?". The answer must land between check-in and two hours past the shift, and never in the future.
export function parseLeaveTime(reply: string, ctx: LeaveContext): Leave {
  const tz = ctx.tz ?? SCHOOL_TZ;
  const t = reply.toLowerCase().replace(/[!?,]+/g, " ").replace(/\s+/g, " ").trim().replace(FILLER, "").replace(/\.$/, "").trim();
  const lo = ctx.checkedInAt.getTime();
  const hi = Math.min(ctx.now.getTime() + MIN, ctx.endsAt.getTime() + 120 * MIN);
  const fits = (at: Date) => at.getTime() >= lo && at.getTime() <= hi;

  const back = ago(t);
  if (back !== null) {
    const at = new Date(ctx.now.getTime() - back * MIN);
    return fits(at) ? { ok: true, at } : { ok: false, reason: "out_of_range" };
  }

  const c = clock(t);
  if (!c) return { ok: false, reason: "unparsed" };
  const hours = c.mer ? [(c.h % 12) + (c.mer === "pm" ? 12 : 0)] : c.h === 0 || c.h > 12 ? [c.h] : [c.h % 12, (c.h % 12) + 12];
  const day = zoned(ctx.endsAt, tz);
  const options = hours
    .flatMap((h) => [0, 1].map((plus) => zonedToUtc(day.y, day.mo, day.d + plus, h, c.mi, tz)))
    .filter(fits)
    .sort((a, b) => Math.abs(a.getTime() - ctx.endsAt.getTime()) - Math.abs(b.getTime() - ctx.endsAt.getTime()));
  return options.length ? { ok: true, at: options[0] } : { ok: false, reason: "out_of_range" };
}
