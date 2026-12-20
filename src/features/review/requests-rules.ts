// Student hour requests and This-is-wrong reports, as Review rows. Pure so the test runner loads it without the app's path aliases.
export type RequestRow = { id: string; who: string; kind: "asked" | "wrong"; what: string; hours: number; at: string };
export type RawRequest = {
  id: string;
  hours: number | string;
  description: string;
  signup_id: string | null;
  created_at: string;
  people: { full_name: string } | { full_name: string }[] | null;
};

const WRONG = /^This is wrong:\s*/;

// Oldest first, the way a queue is worked. A report names its shift in the description the server wrote, so the prefix goes
// and the row's kind says it instead.
export function toRequestRows(raw: RawRequest[]): RequestRow[] {
  return [...raw]
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((r) => {
      const p = Array.isArray(r.people) ? r.people[0] : r.people;
      return { id: r.id, who: p?.full_name ?? "A student", kind: r.signup_id ? "wrong" : "asked", what: r.description.replace(WRONG, ""), hours: Number(r.hours), at: r.created_at };
    });
}

// The student reads the reason on their Hours page, so a reject needs one, short enough to read at a glance.
export const REASON_MAX = 140;
export function reasonError(note: string | undefined): string | undefined {
  const t = note?.trim() ?? "";
  if (!t) return "Add a short reason the student will see.";
  if (t.length > REASON_MAX) return `Keep the reason under ${REASON_MAX} characters.`;
}

const WORDS: Record<string, string> = { not_a_teacher: "Only admins can decide hour requests." };
// A request someone already decided is gone either way, so a replay or a second tab answers ok instead of an error.
export const requestOutcome = (error?: string): { ok: true } | { ok: false; error: string } =>
  !error || error === "request_not_found" ? { ok: true } : { ok: false, error: WORDS[error] ?? "Could not save. Try again." };
