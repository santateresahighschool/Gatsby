// What /check-in shows. The database decides; the kiosk's ?r= code only adds the reason a scan failed,
// so a link opened by hand (or ?r=in with no session behind it) can never show a success.

// My session today: still open (minutes null) or closed with the minutes between in and out.
export type Visit = { shiftId?: string; title: string; room: string; inTime: string; minutes: number | null };

export type CheckInResult =
  | { kind: "in"; title: string; room: string; inTime: string }
  | { kind: "out"; title: string; room: string; minutes: number }
  | { kind: "none"; live?: string }
  | { kind: "adviser" }
  // switchAccount is set only for not_allowed: the signed-in account is the wrong one, so signing out is the next step.
  | { kind: "error"; message: string; action: ErrorAction; live?: string; switchAccount?: true };

// What the one button on an error screen does: "retry" clears the error to show the camera hint, "find" opens the shift list,
// "done" just leaves (the fix is waiting for the adviser or the right room, not another shift).
export type ErrorAction = "retry" | "find" | "done";

// The soonest confirmed shift of mine today that has not opened yet, with the clock time check-in opens, ready to print ("3:15 PM").
export type NextShift = { title: string; opens: string };

// Kiosk error codes (scan, redeem) in plain words. Anything unknown gets the generic line.
const ERRORS: Record<string, string> = {
  bad_code: "That code didn't work. Point your camera at the screen and scan again.",
  ticket_expired: "This code expired. Point your camera at the screen and scan again.",
  ticket_used: "That code was already used. Point your camera at the screen and scan again.",
  rate_limited: "Too many scans. Wait a minute, then scan again.",
  not_allowed: "This code is for a different school. Sign in with your school email, then scan again.",
  not_signed_up: "Not on this shift. Ask your adviser.",
  waitlisted: "You're on the waitlist for this shift. Ask your adviser.",
  no_shift: "No shift is open here right now.",
  offline: "You're offline. Your scan wasn't sent.",
  wrong_word: "That isn't the picture on the screen.",
  no_word: "No picture is up yet. Ask your adviser.",
  paused: "Check-in is paused. Ask your adviser.",
  wrong_room: "This is the wrong room for your shift.",
  shift_full: "This shift is full.",
  overlap: "You already have a shift at this time.",
  grade_not_allowed: "This shift isn't open to your grade.",
  device_in_use: "This phone already checked someone in.",
};
// A fresh scan (or a moment's wait) fixes these, so the button on the error screen says "Try again".
const RETRY = new Set(["bad_code", "ticket_expired", "ticket_used", "rate_limited", "offline", "not_allowed", "wrong_word"]);
// These need a different shift, so the button opens the shift list. Everything else is waiting on an adviser or the room: "Done".
const FIND = new Set(["not_signed_up", "overlap", "shift_full", "grade_not_allowed"]);
const FALLBACK = "That scan didn't go through. Scan the screen again.";

export function scanError(code: string) {
  return ERRORS[code] ?? FALLBACK;
}

// An unknown code says "scan again", so it retries. No shift open with nothing of mine coming up is the one waiting case where the shift list helps.
export function errorAction(code: string, early = false): ErrorAction {
  if (RETRY.has(code) || !(code in ERRORS)) return "retry";
  if (FIND.has(code) || (code === "no_shift" && !early)) return "find";
  return "done";
}

// The kiosk contract: r is in | out | just_in | error:<code>. Only the error carries information the
// session does not, so that is all this returns. A real session wins over it (a double scan fails the second time).
export function errorCode(r: string | undefined): string | null {
  const m = /^error:([a-z_]{1,40})$/.exec(r ?? "");
  return m ? m[1] : r?.startsWith("error") ? "unknown" : null;
}

// Where a scan goes when the database call itself threw. A route handler has no error page of its own, so without this the
// student would see the browser's blank 500. Signed in, /check-in says the scan didn't go through; signed out, so does sign-in.
export const scanCrashTo = (signedIn: boolean) => (signedIn ? "/check-in?r=error:unknown" : "/sign-in?notice=scan");

// No shift open yet reads better with the time the student's own shift opens: "Check-in for Library shelving opens at 3:15 PM."
function earlyLine(next: NextShift) {
  return `Check-in for ${next.title} opens at ${next.opens}.`;
}

// Shown to an adviser who scans a kiosk code: they have no shifts to check in to, so the student errors would only mislead.
export const ADVISER_LINE = "You're signed in as an adviser, so there's nothing to check in. Students see a green Checked in screen when they scan.";

// An open session always wins (a double scan fails the second time). A closed one from earlier today only wins when the scan
// did not fail: a failed scan of a different shift must not look like a checkout. ticket_used stays a checkout, since the
// first scan of that same code is the one that checked the student out.
// A closed session from a different shift than the one live now (a second shift the same day) is history, so it does not hide the
// new shift's picture: the picker shows instead of a stale "Checked out".
export function resolveCheckIn({ r, visit, live, liveId, next, role }: { r?: string; visit?: Visit; live?: string; liveId?: string; next?: NextShift; role?: string }): CheckInResult {
  const code = errorCode(r);
  if (visit && visit.minutes === null) return { kind: "in", title: visit.title, room: visit.room, inTime: visit.inTime };
  const older = visit?.shiftId && liveId && visit.shiftId !== liveId;
  if (visit && !older && !(code && code !== "ticket_used")) return { kind: "out", title: visit.title, room: visit.room, minutes: visit.minutes! };
  if (role === "staff") return { kind: "adviser" };
  if (!code) return { kind: "none", live };
  const early = code === "no_shift" && !!next && !live;
  return { kind: "error", message: early ? earlyLine(next!) : scanError(code), action: errorAction(code, early), live, ...(code === "not_allowed" && { switchAccount: true as const }) };
}

// "3 h 30 m of 25 h" against a goal, "3 h 30 m this term" when the school set none (a goal of 0 would read "0 h of 0 h"). `total` is already printed.
export function hoursLine(total: string, goal: number) {
  return goal > 0 ? `${total} of ${goal} h` : `${total} this term`;
}

// 90 -> "1 h 30 min", 120 -> "2 h", 45 -> "45 min".
export function fmtDuration(minutes: number) {
  const m = Math.max(0, Math.round(minutes));
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h === 0) return `${r} min`;
  return r === 0 ? `${h} h` : `${h} h ${r} min`;
}

// Where /check-in/ticket sends a student after redeeming. A scan can fail with not_allowed because the account has no active
// roster row yet (a first-time student who signed in on the way). Sending them to /check-in would only bounce to the join page
// and lose the scan, so go there with a note, and keep the ticket cookie in case they finish joining within its 10 minutes.
export function afterRedeem(path: string, person: { status: string } | null | undefined): { to: string; keepTicket: boolean } {
  if (errorCode(path.split("?r=")[1]) !== "not_allowed" || person?.status === "active") return { to: path, keepTicket: false };
  return { to: `/not-on-roster?why=${person ? encodeURIComponent(person.status) : "scan"}`, keepTicket: true };
}
