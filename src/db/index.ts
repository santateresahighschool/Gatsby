// The only door to data. Pages call these functions; a Supabase module replaces the bodies, not the callers.
import { SCHOOL, VIEWER_ID, events, hoursEntries, hoursRequests, shifts, signups, students } from "./fixtures";
import type { HoursEntry, HoursItem, KioskCode, Shift, ShiftWithCounts, Signup, SignupRow, Student, StudentWithHours } from "./types";
import { NOW, duration } from "@/lib/time";

export type { Attendance, CreditRule, HoursEntry, HoursItem, HoursRequest, HoursState, KioskCode, Shift, ShiftWithCounts, SignupRow, Student, StudentWithHours } from "./types";

const byStart = (a: Shift, b: Shift) => (a.date + a.start).localeCompare(b.date + b.start);
const total = (studentId: string) =>
  hoursEntries.filter((e) => e.studentId === studentId && !e.voidedReason).reduce((n, e) => n + e.hours, 0);

function withCounts(s: Shift): ShiftWithCounts {
  const rows = signups.filter((x) => x.shiftId === s.id);
  return {
    ...s,
    filled: rows.filter((x) => x.slot === "confirmed").length,
    waitlist: rows.filter((x) => x.slot === "waitlist").length,
    checkedIn: rows.filter((x) => x.attendance !== "signed_up" && x.slot === "confirmed").length,
  };
}

function ranked(): StudentWithHours[] {
  const all = students.map((s) => ({ ...s, hours: total(s.id), rank: 0 }));
  all.sort((a, b) => b.hours - a.hours);
  return all.map((s, i) => ({ ...s, rank: i + 1 }));
}

export async function getSchool() {
  return SCHOOL;
}

export async function getViewer(): Promise<Student> {
  return students.find((s) => s.id === VIEWER_ID)!;
}

export async function getShifts(): Promise<ShiftWithCounts[]> {
  return [...shifts].sort(byStart).map(withCounts);
}

export async function getShift(id: string): Promise<ShiftWithCounts | undefined> {
  const s = shifts.find((x) => x.id === id);
  return s && withCounts(s);
}

export async function getLiveShift(): Promise<ShiftWithCounts | undefined> {
  const live = shifts.find((s) => s.date === NOW.date && s.start <= NOW.time && NOW.time < s.end);
  return live && withCounts(live);
}

export async function getMySignups(studentId = VIEWER_ID) {
  return signups.filter((s) => s.studentId === studentId && s.attendance !== "absent");
}

export async function getSignups(shiftId?: string): Promise<SignupRow[]> {
  return signups
    .filter((s) => !shiftId || s.shiftId === shiftId)
    .map((s) => ({ ...s, student: students.find((x) => x.id === s.studentId)!, shift: shifts.find((x) => x.id === s.shiftId)! }))
    .sort((a, b) => (a.shift.date + a.shift.start).localeCompare(b.shift.date + b.shift.start) || (a.slot === b.slot ? 0 : a.slot === "confirmed" ? -1 : 1));
}

export async function getReviewQueue(): Promise<SignupRow[]> {
  const all = await getSignups();
  return all.filter((s) => s.attendance === "review" || s.attendance === "missing_checkout");
}

export async function getStudents(): Promise<StudentWithHours[]> {
  return ranked();
}

export async function getStudent(id: string) {
  const s = ranked().find((x) => x.id === id);
  if (!s) return undefined;
  const ledger: HoursEntry[] = hoursEntries.filter((e) => e.studentId === id).sort((a, b) => b.date.localeCompare(a.date));
  return { ...s, ledger, goal: SCHOOL.hoursGoal, signups: await getSignups().then((r) => r.filter((x) => x.studentId === id)) };
}

export async function getLeaderboard() {
  return { rows: ranked(), viewerId: VIEWER_ID, goal: SCHOOL.hoursGoal };
}

export async function getMyHours(studentId = VIEWER_ID): Promise<{ total: number; goal: number; term: string; items: HoursItem[] }> {
  const open = (r: Signup) => r.studentId === studentId && r.slot === "confirmed";
  const shiftOf = (r: Signup) => shifts.find((x) => x.id === r.shiftId)!;
  const items: HoursItem[] = [
    ...hoursRequests.filter((r) => r.studentId === studentId).map((r): HoursItem => ({ id: r.id, label: r.label, date: NOW.date, hours: r.hours, state: "waiting" })),
    ...signups
      .filter((r) => open(r) && (r.attendance === "review" || r.attendance === "missing_checkout"))
      .map((r): HoursItem => ({
        id: r.id,
        label: shiftOf(r).title,
        date: shiftOf(r).date,
        hours: r.attendance === "review" ? (r.credit ?? duration(shiftOf(r).start, shiftOf(r).end)) : null,
        state: "waiting",
      })),
    ...hoursEntries
      .filter((e) => e.studentId === studentId && !e.voidedReason)
      .map((e): HoursItem => ({ id: e.id, label: e.label, date: e.date, hours: e.hours, state: "credited" })),
    ...signups
      .filter((r) => open(r) && r.attendance === "absent")
      .map((r): HoursItem => ({ id: r.id, label: shiftOf(r).title, date: shiftOf(r).date, hours: null, state: "absent" })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  return { total: total(studentId), goal: SCHOOL.hoursGoal, term: SCHOOL.term, items };
}

// Stub: the backend replaces this with a server-issued rotating code. Deterministic from a time window for now.
const WINDOW_MS = 30_000;
export async function getKioskCode(shiftId: string): Promise<KioskCode> {
  const now = Date.now();
  const win = Math.floor(now / WINDOW_MS);
  let h = win * 2654435761;
  let s = "";
  for (let i = 0; i < 10; i++) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) + i;
    s += (h >>> 0).toString(36).slice(-1);
  }
  return { code: `${shiftId}.${s}`, secondsLeft: Math.ceil((WINDOW_MS - (now % WINDOW_MS)) / 1000) };
}

export async function getEvents() {
  return events;
}
