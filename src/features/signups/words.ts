// What a refused signup or hours write says. Shared by the signup, hours and grade actions; not a "use server" file, so it can export values.
const WORDS: Record<string, string> = {
  not_a_teacher: "Only admins can change this.",
  signup_not_found: "That signup is gone. Refresh the page.",
  person_not_found: "That student is no longer on the roster.",
  shift_not_found: "That shift is gone. Refresh the page.",
  shift_cancelled: "That shift was cancelled.",
  shift_not_started: "That shift has not started yet.",
  shift_closed: "That shift is closed.",
  waitlisted_cannot_attend: "Waitlisted students cannot be marked.",
  already_signed_up: "Already on that shift.",
  already_credited: "Already credited, so it stays.",
  wrong_audience: "That shift is not open to students.",
  bad_hours: "Hours cannot be zero.",
  reason_required: "Add a reason.",
  grade_not_offered: "This school does not offer that grade.",
  batch_not_found: "Nothing to undo.",
  batch_already_undone: "Already undone.",
  batch_too_large: "That is too many at once. Split them up.",
  no_change: "Already marked that way.",
  needs_attention: "That signup needs a look first.",
  changed_since: "That changed since you opened it. Refresh the page.",
  bad_times: "Check-out has to be after check-in.",
};

// What a blank reason becomes; the same words as bulk_add_hours writes, so the screen and the ledger agree.
export const hoursWhy = (reason: string, delta: number) => reason.trim() || (delta > 0 ? "Hours added by your adviser" : "Hours adjusted by your adviser");
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const wordsFor = (reason: string, fallback = "Could not save. Try again.") => WORDS[reason] ?? fallback;
export const say = (e: unknown, fallback?: string) => wordsFor(e instanceof Error ? e.message : "", fallback);

// A row that already matched what the teacher asked for is a done job, not a refusal: undo and redo replays land here.
export const refused = <S extends { reason: string }>(skipped: S[]): S[] => skipped.filter((s) => s.reason !== "no_change");
