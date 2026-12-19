// What /check-in shows. The database decides; the kiosk's ?r= code only adds the reason a scan failed,
// so a link opened by hand (or ?r=in with no session behind it) can never show a success.

// My session today: still open (minutes null) or closed with the minutes between in and out.
export type Visit = { title: string; room: string; inTime: string; minutes: number | null };

export type CheckInResult =
  | { kind: "in"; title: string; room: string; inTime: string }
  | { kind: "out"; title: string; room: string; minutes: number }
  | { kind: "none"; live?: string }
  | { kind: "error"; message: string; live?: string };

// Kiosk error codes (scan, redeem) in plain words. Anything unknown gets the generic line.
const ERRORS: Record<string, string> = {
  bad_code: "That code didn't work. Scan the screen again.",
  ticket_expired: "This code expired. Scan the screen again.",
  ticket_used: "That code was already used. Scan the screen again.",
  rate_limited: "Too many scans. Wait a minute, then scan again.",
  not_allowed: "This code isn't for your account.",
  not_signed_up: "Not on this shift. Ask your adviser.",
  waitlisted: "You're on the waitlist for this shift. Ask your adviser.",
  no_shift: "No shift is open here right now.",
  offline: "You're offline. Your scan wasn't sent.",
  wrong_word: "That isn't the picture on the screen.",
  no_word: "No picture is up yet. Ask your adviser.",
  paused: "Check-in is paused. Ask your adviser.",
};
const FALLBACK = "That scan didn't go through. Scan the screen again.";

export function scanError(code: string) {
  return ERRORS[code] ?? FALLBACK;
}

// The kiosk contract: r is in | out | just_in | error:<code>. Only the error carries information the
// session does not, so that is all this returns. A real session wins over it (a double scan fails the second time).
export function errorCode(r: string | undefined): string | null {
  const m = /^error:([a-z_]{1,40})$/.exec(r ?? "");
  return m ? m[1] : r?.startsWith("error") ? "unknown" : null;
}

export function resolveCheckIn({ r, visit, live }: { r?: string; visit?: Visit; live?: string }): CheckInResult {
  const code = errorCode(r);
  if (!visit) return code ? { kind: "error", message: scanError(code), live } : { kind: "none", live };
  if (visit.minutes === null) return { kind: "in", title: visit.title, room: visit.room, inTime: visit.inTime };
  return { kind: "out", title: visit.title, room: visit.room, minutes: visit.minutes };
}

// 90 -> "1 h 30 min", 120 -> "2 h", 45 -> "45 min".
export function fmtDuration(minutes: number) {
  const m = Math.max(0, Math.round(minutes));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h === 0) return `${r} min`;
  return r === 0 ? `${h} h` : `${h} h ${r} min`;
}
