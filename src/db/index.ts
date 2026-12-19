// The only door to data. Pages call these functions; they read Supabase as the signed-in person, so RLS decides what each role sees.
import { cache } from "react";
import { getMe, requirePerson } from "@/features/auth/session";
import { createClient } from "@/lib/supabase/server";
import { clock, dayShort, local, nowIn } from "@/lib/time";
import type { Attendance, CreditRule, HoursEntry, HoursItem, KioskCodes, Shift, ShiftWithCounts, Signup, SignupRow, Student, StudentWithHours } from "./types";
import { inProgress, isOver } from "./hours-outcomes";
import { SHIFT_COLS, shiftFacts, type ShiftJoin } from "./to-shift";
import { isLateCancel } from "./cancelled";
import { reportOf, requestItems, termResolver, turnedDownReports } from "./hours-requests";

export type { Attendance, CreditRule, HoursEntry, HoursItem, HoursRequest, HoursState, KioskCodes, KioskLive, Shift, ShiftWithCounts, SignupRow, Student, StudentWithHours } from "./types";

const db = cache(createClient);

const ctx = cache(async () => {
  const [person, supabase, me] = await Promise.all([requirePerson(), db(), getMe()]);
  const school = me?.school;
  if (!school) throw new Error("school_not_found");
  return { person, supabase, school };
});

function must<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error || r.data === null) throw new Error(r.error?.message ?? "no_data");
  return r.data;
}

const student = (p: { id: string; full_name: string; grade: number | null }): Student => ({ id: p.id, name: p.full_name, grade: p.grade as Student["grade"] });
const byStart = (a: Shift, b: Shift) => (a.date + a.start).localeCompare(b.date + b.start);
const num = (n: number | string | null | undefined) => Number(n ?? 0);

function toShift(s: ShiftJoin, tz: string): Shift {
  const a = local(s.starts_at, tz);
  const b = local(s.ends_at, tz);
  return {
    id: s.id,
    eventId: s.event_id,
    title: s.events.title,
    date: a.date,
    start: a.time,
    end: b.time,
    capacity: s.capacity,
    ...shiftFacts(s),
    creditRule: s.events.credit_rule as CreditRule,
    qr: s.qr_enabled,
    ...(s.grades?.length ? { grades: s.grades } : {}),
    ...(s.events.description?.trim() ? { description: s.events.description.trim() } : {}),
    fixedHours: Number(s.fixed_hours ?? s.events.fixed_hours) || undefined,
  };
}

// Scoped by the caller: one shift by id, the shifts still running or ahead, or no scope for the console store.
type ShiftScope = { id?: string; endsAfter?: string; startsBefore?: string };

async function shiftRows(scope: ShiftScope = {}): Promise<{ shift: Shift; row: ShiftJoin; checkedIn: number }[]> {
  const { supabase, school } = await ctx();
  let q = supabase.from("shifts").select(`${SHIFT_COLS}, sessions(count)`).order("starts_at");
  if (scope.id) q = q.eq("id", scope.id);
  if (scope.endsAfter) q = q.gte("ends_at", scope.endsAfter);
  if (scope.startsBefore) q = q.lt("starts_at", scope.startsBefore);
  return (must(await q) as unknown as ShiftJoin[]).map((row) => ({ row, shift: toShift(row, school.timezone), checkedIn: row.sessions[0]?.count ?? 0 }));
}

const withCounts = ({ shift, row, checkedIn }: Awaited<ReturnType<typeof shiftRows>>[number]): ShiftWithCounts => ({
  ...shift,
  filled: row.confirmed_count,
  waitlist: row.waitlist_count,
  checkedIn,
});

type SignupJoin = {
  id: string;
  shift_id: string;
  person_id: string;
  slot: string;
  seq: number;
  review_status: string;
  people: { id: string; full_name: string; grade: number | null };
  sessions: { checked_in_at: string; checked_out_at: string | null; attention_reasons: string[]; attention_cleared_at: string | null; auto_closed: boolean } | null;
  hours_entries: { hours: number; voided_at: string | null }[];
};

function attendanceOf(g: SignupJoin, shift: ShiftJoin): Attendance {
  if (g.review_status === "present") return "present";
  if (g.review_status === "absent") return "absent";
  const se = g.sessions;
  if (!se) return "signed_up";
  if (!se.checked_out_at) return new Date(shift.ends_at).getTime() < Date.now() ? "missing_checkout" : "here";
  return "review";
}

async function loadSignups(filter: { shiftId?: string; personId?: string }): Promise<SignupRow[]> {
  const { supabase, school } = await ctx();
  let q = supabase
    .from("signups")
    .select(`id, shift_id, person_id, slot, seq, review_status, people!signups_person_id_fkey(id, full_name, grade), shifts!inner(${SHIFT_COLS}), sessions(checked_in_at, checked_out_at, attention_reasons, attention_cleared_at, auto_closed), hours_entries(hours, voided_at)`)
    .eq("state", "active");
  if (filter.shiftId) q = q.eq("shift_id", filter.shiftId);
  if (filter.personId) q = q.eq("person_id", filter.personId);
  const rows = must(await q) as unknown as (SignupJoin & { shifts: ShiftJoin })[];

  const waitPos = new Map<string, number>();
  const seen = new Map<string, number>();
  for (const g of [...rows].filter((r) => r.slot === "waitlist").sort((a, b) => a.seq - b.seq)) {
    const n = (seen.get(g.shift_id) ?? 0) + 1;
    seen.set(g.shift_id, n);
    waitPos.set(g.id, n);
  }

  const out = rows.map((g): SignupRow => {
    const shift = toShift(g.shifts, school.timezone);
    const se = Array.isArray(g.sessions) ? g.sessions[0] ?? null : g.sessions;
    const attendance = attendanceOf({ ...g, sessions: se }, g.shifts);
    const credited = g.hours_entries.filter((h) => !h.voided_at).reduce((n, h) => n + num(h.hours), 0);
    const flagged = se && se.attention_reasons.length > 0 && !se.attention_cleared_at;
    return {
      id: g.id,
      shiftId: g.shift_id,
      studentId: g.person_id,
      slot: g.slot as Signup["slot"],
      waitlistPosition: waitPos.get(g.id),
      attendance,
      checkedIn: se ? local(se.checked_in_at, school.timezone).time : undefined,
      checkedOut: se?.checked_out_at ? local(se.checked_out_at, school.timezone).time : undefined,
      credit: credited > 0 ? credited : g.shifts.events.credit_rule === "fixed" ? num(g.shifts.fixed_hours ?? g.shifts.events.fixed_hours) : undefined,
      flag: flagged ? (se.attention_reasons.includes("auto_closed") ? "auto_closed" : "poster") : undefined,
      student: student(g.people),
      shift,
    };
  });
  return out.sort((a, b) => (a.shift.date + a.shift.start).localeCompare(b.shift.date + b.shift.start) || (a.slot === b.slot ? 0 : a.slot === "confirmed" ? -1 : 1));
}

// People who cancelled their own signup on one shift, newest cancel last, with when and whether it was inside the last 24 hours.
export type CancelledSignup = { id: string; studentId: string; name: string; grade: Student["grade"]; at: string; late: boolean };
export async function cancelledSignups(shiftId: string): Promise<CancelledSignup[]> {
  const { supabase, school } = await ctx();
  const rows = must(
    await supabase
      .from("signups")
      .select("id, person_id, cancelled_at, people!signups_person_id_fkey(id, full_name, grade), shifts!inner(starts_at)")
      .eq("state", "cancelled")
      .eq("shift_id", shiftId)
      .not("cancelled_at", "is", null)
      .order("cancelled_at"),
  );
  return rows.flatMap((r) => {
    const g = Array.isArray(r.people) ? r.people[0] : r.people;
    const sh = Array.isArray(r.shifts) ? r.shifts[0] : r.shifts;
    if (!r.cancelled_at || !g || !sh) return [];
    const w = local(r.cancelled_at, school.timezone);
    return [{ id: r.id, studentId: r.person_id, name: g.full_name, grade: g.grade as Student["grade"], at: `${dayShort(w.date)} ${clock(w.time, true)}`, late: isLateCancel(r.cancelled_at, sh.starts_at) }];
  });
}

async function termHours(): Promise<Map<string, number>> {
  const { supabase } = await ctx();
  const rows = must(await supabase.from("person_hours").select("person_id, hours"));
  return new Map(rows.map((r) => [r.person_id!, num(r.hours)]));
}

function rank(list: (Student & { joined?: boolean })[], hours: Map<string, number>): StudentWithHours[] {
  const all = list.map((s) => ({ ...s, hours: hours.get(s.id) ?? 0, rank: 0 }));
  all.sort((a, b) => b.hours - a.hours || a.name.localeCompare(b.name));
  return all.map((s, i) => ({ ...s, rank: i + 1 }));
}

// The school row's timezone: the one clock every school-local date and time is read on.
export async function getTimezone(): Promise<string> {
  return (await ctx()).school.timezone;
}

// Cached for the request: the layout, the page and a few reads each ask for it, and the answer cannot change inside one render.
export const getSchool = cache(async () => {
  const { supabase, school } = await ctx();
  // current_term_id() in one read instead of an rpc then a select: the latest term already started in the
  // school's timezone, else the earliest one. RLS keeps the list to this school.
  const terms = (await supabase.from("terms").select("name, starts_on").order("starts_on")).data ?? [];
  const today = local(new Date(), school.timezone).date;
  const term = terms.filter((t) => t.starts_on <= today).at(-1) ?? terms[0];
  return { name: school.name, term: term?.name ?? "", termStart: term?.starts_on ?? null, terms, hoursGoal: num(school.hours_goal), timezone: school.timezone };
});

export async function getViewer(): Promise<Student> {
  return student((await ctx()).person);
}

export async function getShifts(): Promise<ShiftWithCounts[]> {
  return (await shiftRows()).map(withCounts).sort(byStart);
}

// What a student or the kiosk picker can still act on: shifts that have not ended, with an hour of slack for the exact check callers make.
// Cancelled ones are dropped unless the caller keeps them (the student's Shifts page, for a shift they were already credited on).
export async function getUpcomingShifts({ keepCancelled = false }: { keepCancelled?: boolean } = {}): Promise<ShiftWithCounts[]> {
  const rows = await shiftRows({ endsAfter: new Date(Date.now() - 3_600_000).toISOString() });
  return rows.filter((r) => keepCancelled || !r.shift.cancelled).map(withCounts).sort(byStart);
}

export async function getShift(id: string): Promise<ShiftWithCounts | undefined> {
  const found = (await shiftRows({ id }))[0];
  return found && withCounts(found);
}

export async function getLiveShift(): Promise<ShiftWithCounts | undefined> {
  const { school } = await ctx();
  const now = nowIn(school.timezone);
  const rows = await shiftRows({ endsAfter: new Date().toISOString(), startsBefore: new Date(Date.now() + 86_400_000).toISOString() });
  const live = rows.find(({ shift: s }) => s.date === now.date && s.start <= now.time && now.time < s.end);
  return live && withCounts(live);
}

// A student reads only their own signups, so their real place in line comes from my_waitlist_positions.
async function myPlaces(): Promise<Map<string, number>> {
  const { supabase } = await ctx();
  const { data, error } = await supabase.rpc("my_waitlist_positions");
  return new Map(error || !data ? [] : data.map((r) => [r.signup_id, r.place]));
}

export async function getMySignups(studentId?: string): Promise<Signup[]> {
  const { person } = await ctx();
  const [rows, places] = await Promise.all([loadSignups({ personId: studentId ?? person.id }), studentId ? undefined : myPlaces()]);
  return rows.filter((r) => r.attendance !== "absent").map((r) => ({ id: r.id, shiftId: r.shiftId, studentId: r.studentId, slot: r.slot, waitlistPosition: places ? places.get(r.id) : r.waitlistPosition, attendance: r.attendance, checkedIn: r.checkedIn, checkedOut: r.checkedOut, credit: r.credit, flag: r.flag }));
}

export async function getSignups(shiftId?: string): Promise<SignupRow[]> {
  return loadSignups({ shiftId });
}

export async function getReviewQueue(): Promise<SignupRow[]> {
  const all = await getSignups();
  return all.filter((s) => s.attendance === "review" || s.attendance === "missing_checkout");
}

export async function getStudents(): Promise<StudentWithHours[]> {
  const { supabase } = await ctx();
  const [people, hours] = await Promise.all([
    supabase.from("people").select("id, full_name, grade, auth_user_id").eq("role", "student").eq("status", "active"),
    termHours(),
  ]);
  return rank(must(people).map((p) => ({ ...student(p), joined: p.auth_user_id != null })), hours);
}

async function ledger(personId: string): Promise<HoursEntry[]> {
  const { supabase, school } = await ctx();
  const rows = must(await supabase.from("hours_entries").select("id, person_id, kind, hours, reason, effective_at, void_reason").eq("person_id", personId).order("effective_at", { ascending: false }));
  return rows.map((e) => ({
    id: e.id,
    studentId: e.person_id,
    date: local(e.effective_at, school.timezone).date,
    label: e.reason,
    hours: num(e.hours),
    reason: e.kind === "shift" ? undefined : e.reason,
    voidedReason: e.void_reason ?? undefined,
  }));
}

// Cached so the page and its generateMetadata share one load instead of paying for it twice.
export const getStudent = cache(async (id: string) => {
  const [all, entries, signups, school] = await Promise.all([getStudents(), ledger(id), loadSignups({ personId: id }), getSchool()]);
  const found = all.find((x) => x.id === id);
  if (!found) return undefined;
  return { ...found, ledger: entries, goal: school.hoursGoal, term: school.term, termStart: school.termStart, terms: school.terms, signups };
});

export async function getLeaderboard() {
  const { supabase, person } = await ctx();
  const [rows, school] = await Promise.all([supabase.rpc("leaderboard"), getSchool()]);
  const list: StudentWithHours[] = must(rows).map((r) => ({ id: r.person_id, name: r.full_name, grade: r.grade as Student["grade"], hours: num(r.hours), rank: Number(r.rank) }));
  return { rows: list, viewerId: person.id, goal: school.hoursGoal, term: school.term };
}

export async function getMyHours(studentId?: string): Promise<{ total: number; goal: number; term: string; items: HoursItem[] }> {
  const { supabase, person, school } = await ctx();
  const id = studentId ?? person.id;
  const [outcomes, requests, entries, hours, info] = await Promise.all([
    supabase.from("my_shift_outcomes").select("*"),
    supabase.from("hours_requests").select("id, description, hours, status, review_note, signup_id, created_at").eq("person_id", id).in("status", ["pending", "rejected"]).order("created_at", { ascending: false }).limit(100),
    supabase.from("hours_entries").select("id, hours, reason, effective_at, void_reason, terms(name)").eq("person_id", id),
    termHours(),
    getSchool(),
  ]);
  const [tz, termOn, reports] = [school.timezone, termResolver(info.terms, info.term), turnedDownReports(must(requests))];
  const items: HoursItem[] = [
    ...requestItems(must(requests), must(entries), tz, info.term, termOn),
    ...must(outcomes)
      .filter((o) => o.slot === "confirmed" && o.outcome !== "credited" && (isOver(o.ends_at, Date.now()) || inProgress(o.checked_in_at, o.ends_at, Date.now())))
      .map((o): HoursItem => ({
        id: o.signup_id!,
        label: o.title!,
        date: local(o.starts_at!, tz).date,
        hours: o.outcome === "absent" ? null : o.checked_out_at ? (new Date(o.checked_out_at).getTime() - new Date(o.checked_in_at!).getTime()) / 3_600_000 : null,
        state: o.outcome === "absent" ? "absent" : "waiting",
        term: termOn(local(o.starts_at!, tz).date),
        canReport: !!o.can_dispute && isOver(o.ends_at, Date.now()),
        live: !isOver(o.ends_at, Date.now()) && !o.checked_out_at,
        reported: !!o.dispute_id,
        ...reportOf(reports, o.signup_id!),
      })),
    ...must(entries)
      .filter((e) => !e.void_reason)
      .map((e): HoursItem => ({ id: e.id, label: e.reason, date: local(e.effective_at, tz).date, hours: num(e.hours), state: "credited", term: (e.terms as unknown as { name: string } | null)?.name ?? info.term })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  return { total: hours.get(id) ?? 0, goal: info.hoursGoal, term: info.term, items };
}

type CodesRow = { server_now: string; window_seconds: number; opens_at: string; starts_at: string; ends_at: string; paused?: boolean; codes: KioskCodes["codes"] };
const toCodes = (r: CodesRow): KioskCodes => ({
  serverNow: r.server_now, windowSeconds: r.window_seconds, opensAt: r.opens_at, startsAt: r.starts_at, endsAt: r.ends_at, paused: r.paused === true, codes: r.codes,
});

// The server owns the codes. The screen gets this window's and the next two and shows each on the server's clock.
export async function getKioskCodes(shiftId: string): Promise<KioskCodes> {
  const { supabase } = await ctx();
  return toCodes(must(await supabase.rpc("kiosk_codes", { p_shift_id: shiftId })) as unknown as CodesRow);
}

// A new secret for the shift: every code shown so far stops working at once.
export async function rotateKioskCode(shiftId: string): Promise<KioskCodes> {
  const { supabase } = await ctx();
  return toCodes(must(await supabase.rpc("rotate_kiosk_code", { p_shift_id: shiftId })) as unknown as CodesRow);
}

// Stop or restart check-in at the door: pausing kills every code shown so far and the screen gets none until it resumes.
export async function setKioskPaused(shiftId: string, paused: boolean): Promise<KioskCodes> {
  const { supabase } = await ctx();
  return toCodes(must(await supabase.rpc("set_kiosk_paused", { p_shift_id: shiftId, p_paused: paused })) as unknown as CodesRow);
}

export * from "./roles";
export * from "./kiosk";
export { dropCutoffHours, getMyDuties, getOpenStaffShifts, getStaffAlerts, getStaffOnNight, getStaffShift } from "./duties";
export * from "./schedule";
export { getMyAssignments } from "./assignments";
