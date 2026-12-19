import { local } from "@/lib/time";
import type { HoursItem } from "./types";

export type AskedRow = { id: string; description: string; hours: number | string; status: string; review_note: string | null; signup_id: string | null; created_at: string };

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

// What a student asked for outside a shift: still waiting, or turned down this term with the teacher's reason.
// A rejected request goes away once the student has asked for the same thing again or had it credited.
export function requestItems(rows: AskedRow[], credited: { reason: string; effective_at: string }[], tz: string, term: string, termOn: (date: string) => string): HoursItem[] {
  const own = rows.filter((r) => !r.signup_id);
  const superseded = (r: AskedRow) =>
    own.some((q) => q.created_at > r.created_at && same(q.description, r.description)) || credited.some((e) => e.effective_at > r.created_at && same(e.reason, r.description));
  return own
    .filter((r) => r.status === "pending" || (r.status === "rejected" && termOn(local(r.created_at, tz).date) === term && !superseded(r)))
    .map((r): HoursItem => {
      const date = local(r.created_at, tz).date;
      return { id: r.id, label: r.description, date, hours: Number(r.hours), state: r.status === "rejected" ? "rejected" : "waiting", term: termOn(date), asked: true, note: r.review_note?.trim() || undefined };
    });
}

// Shift reports the teacher turned down, by shift, each with the reason if one was given.
export function turnedDownReports(rows: AskedRow[]) {
  return new Map(rows.filter((r) => r.signup_id && r.status === "rejected").map((r) => [r.signup_id!, r.review_note?.trim() || ""]));
}

export const reportOf = (reports: Map<string, string>, signupId: string) => ({ turnedDown: reports.has(signupId), note: reports.get(signupId) || undefined });

// A request or an outcome has no term of its own, so it belongs to the latest term that had started by its date.
export const termResolver = (terms: { name: string; starts_on: string }[], current: string) => (date: string) =>
  [...terms].reverse().find((t) => t.starts_on <= date)?.name ?? terms[0]?.name ?? current;
