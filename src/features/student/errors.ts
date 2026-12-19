// Database codes from sign_up, cancel_signup and the signups guard, in the words a student reads.
// Shared by every student write (sign up, drop, hours requests, recovery).

export type Reason =
  | "shift_full"
  | "overlap"
  | "shift_closed"
  | "shift_started"
  | "shift_cancelled"
  | "shift_not_found"
  | "grade_not_allowed"
  | "wrong_audience"
  | "already_signed_up"
  | "signup_not_found"
  | "not_a_student"
  | "requests_off"
  | "already_disputed"
  | "already_credited"
  | "shift_not_started"
  | "waitlisted_cannot_attend"
  | "offline"
  | "error";

const COPY: Record<Reason, string> = {
  shift_full: "Someone took the last spot.",
  overlap: "You have another shift then.",
  shift_closed: "Signups for this shift are closed.",
  shift_started: "Started. Talk to your teacher.",
  shift_cancelled: "This shift was cancelled.",
  shift_not_found: "This shift is gone.",
  grade_not_allowed: "This shift is for another grade.",
  wrong_audience: "Staff only.",
  already_signed_up: "You're already on this shift.",
  signup_not_found: "Already dropped.",
  not_a_student: "Only students can sign up.",
  requests_off: "Your teacher turned this off.",
  already_disputed: "You already reported this one.",
  already_credited: "These hours are already credited.",
  shift_not_started: "This shift has not started yet.",
  waitlisted_cannot_attend: "You were on the waitlist for this shift.",
  offline: "Not saved. You're offline.",
  error: "Not saved. Try again.",
};

// Postgres raises the bare code as the message; anything else is an unknown failure.
export function reasonOf(message: string | undefined | null): Reason {
  const m = (message ?? "").trim();
  return Object.hasOwn(COPY, m) ? (m as Reason) : "error";
}

export function say(reason: Reason, clash?: string): string {
  if (reason === "overlap" && clash) return `You're at ${clash} then.`;
  return COPY[reason];
}

// Reasons where trying the same thing again could work.
export const retryable = (r: Reason) => r === "offline" || r === "error";

export function ordinal(n: number): string {
  const t = n % 100;
  if (t >= 11 && t <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}
