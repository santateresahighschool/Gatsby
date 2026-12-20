// Calendar reads and writes (ADR 0036). Every call acts as the signed-in teacher; each write returns its batch id so the screen can undo it or say "Don't text".
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/types";
import { roleJson, type RoleDraft } from "./roles";
import type { CreditRule } from "./types";

// updatedAt stays the raw Postgres string: a Date drops the microseconds the stale check compares.
export type ScheduleRow = {
  id: string;
  eventId: string;
  title: string;
  tag: string | null;
  location: string;
  ownLocation: boolean;
  startsAt: string;
  endsAt: string;
  capacity: number;
  confirmedCount: number;
  waitlistCount: number;
  checkedIn: number;
  audience: string;
  pay: string;
  roleName: string | null;
  position: number;
  seriesId: string | null;
  seriesSize: number;
  cancelledAt: string | null;
  clashCount: number;
  creditRule: CreditRule;
  updatedAt: string;
  canEdit: boolean;
};

// start and end are absolute timestamps; moveDays keeps the local wall clock across DST, deltaMinutes shifts both ends.
// location present means set it, and '' or null clears the override back to the event's place.
export type EditItem = {
  shiftId: string;
  expectedUpdatedAt?: string;
  start?: string;
  end?: string;
  moveDays?: number;
  deltaMinutes?: number;
  capacity?: number;
  location?: string | null;
  title?: string; // the event's, so it renames every shift of the event
};

export type Skipped = { id: string; reason: string };
export type ScheduleRowChange = { id: string; updatedAt: string; startsAt?: string; endsAt?: string; capacity?: number; location?: string | null };
// promoted > 0: a raised capacity moved waitlisted students in, which cannot be taken back, so offer no Undo.
export type ScheduleResult = { batchId: string; applied: number; skipped: Skipped[]; texting?: number; promoted?: number; rows?: ScheduleRowChange[] };
export type UndoResult = { batchId: string; reverted: number; skipped: Skipped[]; rows: ScheduleRowChange[] };

// Dates are YYYY-MM-DD in the school's timezone, kept as picked: no-school days stay and are named in the result.
export type DatesDraft = { title: string; dates: string[]; location: string; roles: RoleDraft[]; creditRule?: CreditRule; tag?: string; batchId?: string };
export type DatesResult = { batchId: string; eventId: string; shiftIds: string[]; noSchoolDates: string[]; minimumDays: string[] };

export type LocationPreset = { id: string; match: string; location: string; position: number };
export type HistoryRow = { batchId: string; kind: "create" | "edit" | "delete"; createdAt: string; actor: string; actorName: string | null; count: number; undoneAt: string | null; quiet: boolean; promoted: number };

const must = <T>(r: { data: T | null; error: { message: string } | null }): T => {
  if (r.error || r.data === null) throw new Error(r.error?.message ?? "no_data");
  return r.data;
};

type RawRowChange = { id: string; updated_at: string; starts_at?: string; ends_at?: string; capacity?: number; location?: string | null };
type RawResult = { batch_id: string; applied: number; skipped: Skipped[]; texting?: number; promoted?: number; rows?: RawRowChange[] };

const rowChange = (r: RawRowChange): ScheduleRowChange => ({
  id: r.id,
  updatedAt: r.updated_at,
  ...(r.starts_at !== undefined ? { startsAt: r.starts_at } : {}),
  ...(r.ends_at !== undefined ? { endsAt: r.ends_at } : {}),
  ...(r.capacity !== undefined ? { capacity: r.capacity } : {}),
  ...("location" in r ? { location: r.location ?? null } : {}),
});

const result = (r: RawResult): ScheduleResult => ({
  batchId: r.batch_id,
  applied: r.applied,
  skipped: r.skipped ?? [],
  ...(r.texting !== undefined ? { texting: r.texting } : {}),
  ...(r.promoted !== undefined ? { promoted: r.promoted } : {}),
  ...(r.rows ? { rows: r.rows.map(rowChange) } : {}),
});

const itemJson = (i: EditItem): Json => ({
  shift_id: i.shiftId,
  ...(i.expectedUpdatedAt !== undefined ? { expected_updated_at: i.expectedUpdatedAt } : {}),
  ...(i.start !== undefined ? { start: i.start } : {}),
  ...(i.end !== undefined ? { end: i.end } : {}),
  ...(i.moveDays !== undefined ? { move_days: i.moveDays } : {}),
  ...(i.deltaMinutes !== undefined ? { delta_minutes: i.deltaMinutes } : {}),
  ...(i.capacity !== undefined ? { capacity: i.capacity } : {}),
  ...("location" in i ? { location: i.location ?? null } : {}),
  ...(i.title !== undefined ? { title: i.title } : {}),
});

// Range is inclusive local dates; overnight shifts that began the evening before come along.
export async function getShiftsBetween(from: string, to: string): Promise<ScheduleRow[]> {
  const supabase = await createClient();
  const rows = must(await supabase.rpc("shifts_between", { p_from: from, p_to: to }));
  return rows.map((r) => ({
    id: r.id,
    eventId: r.event_id,
    title: r.title,
    tag: r.tag,
    location: r.location,
    ownLocation: r.own_location,
    startsAt: r.starts_at,
    endsAt: r.ends_at,
    capacity: r.capacity,
    confirmedCount: r.confirmed_count,
    waitlistCount: r.waitlist_count,
    checkedIn: Number(r.checked_in),
    audience: r.audience,
    pay: r.pay,
    roleName: r.role_name,
    position: r.position,
    seriesId: r.series_id,
    seriesSize: Number(r.series_size),
    cancelledAt: r.cancelled_at,
    clashCount: Number(r.clash_count),
    creditRule: r.credit_rule as CreditRule,
    updatedAt: r.updated_at,
    canEdit: r.can_edit,
  }));
}

export async function createOnDates(d: DatesDraft): Promise<DatesResult> {
  const supabase = await createClient();
  const batchId = d.batchId ?? crypto.randomUUID();
  const res = must(
    await supabase.rpc("create_on_dates", {
      p_batch_id: batchId,
      p_title: d.title,
      p_dates: d.dates,
      p_location: d.location,
      p_roles: d.roles.map(roleJson),
      ...(d.creditRule ? { p_credit_rule: d.creditRule } : {}),
      ...(d.tag ? { p_tag: d.tag } : {}),
    }),
  ) as { event_id: string; shift_ids: string[]; no_school_dates?: string[]; minimum_days?: string[] };
  return { batchId, eventId: res.event_id, shiftIds: res.shift_ids, noSchoolDates: res.no_school_dates ?? [], minimumDays: res.minimum_days ?? [] };
}

export async function copyToDates(shiftIds: string[], dates: string[], batchId: string = crypto.randomUUID()): Promise<{ batchId: string; shiftIds: string[] }> {
  const supabase = await createClient();
  const res = must(await supabase.rpc("copy_shifts_to_dates", { p_batch_id: batchId, p_shift_ids: shiftIds, p_dates: dates })) as { shift_ids: string[] };
  return { batchId, shiftIds: res.shift_ids };
}

// Each item applies or is skipped with a reason (stale, started, below_confirmed...); quiet pulls back the change texts.
export async function editShifts(items: EditItem[], opts: { batchId?: string; quiet?: boolean } = {}): Promise<ScheduleResult> {
  const supabase = await createClient();
  const batchId = opts.batchId ?? crypto.randomUUID();
  const res = must(
    await supabase.rpc("edit_shifts", { p_batch_id: batchId, p_items: items.map(itemJson), ...(opts.quiet ? { p_quiet: true } : {}) }),
  ) as RawResult;
  return { ...result(res), batchId };
}

export async function deleteEmptyShifts(ids: string[], batchId: string = crypto.randomUUID()): Promise<ScheduleResult> {
  const supabase = await createClient();
  const res = must(await supabase.rpc("delete_empty_shifts", { p_batch_id: batchId, p_shift_ids: ids })) as RawResult;
  return { ...result(res), batchId };
}

// Works on creations, copies, edits and deletes alike; skipped items stay open so a retry after a later undo works.
export async function undoSchedule(batchId: string): Promise<UndoResult> {
  const supabase = await createClient();
  const res = must(await supabase.rpc("undo_schedule_batch", { p_batch_id: batchId })) as {
    batch_id: string;
    reverted: number;
    skipped: Skipped[];
    rows?: RawRowChange[];
  };
  return { batchId: res.batch_id, reverted: res.reverted, skipped: res.skipped ?? [], rows: (res.rows ?? []).map(rowChange) };
}

// Returns how many queued texts were pulled back.
export async function dontText(batchId: string): Promise<number> {
  const supabase = await createClient();
  return must(await supabase.rpc("schedule_dont_text", { p_batch_id: batchId }));
}

export async function scheduleHistory(limit?: number): Promise<HistoryRow[]> {
  const supabase = await createClient();
  const rows = must(await supabase.rpc("schedule_history", limit !== undefined ? { p_limit: limit } : {}));
  return rows.map((r) => ({
    batchId: r.batch_id,
    kind: r.kind as HistoryRow["kind"],
    createdAt: r.created_at,
    actor: r.actor,
    actorName: r.actor_name,
    count: r.count,
    undoneAt: r.undone_at,
    quiet: r.quiet,
    promoted: r.promoted,
  }));
}

export async function listLocationPresets(): Promise<LocationPreset[]> {
  const supabase = await createClient();
  const rows = must(await supabase.from("location_presets").select("id, match, location, position").order("position"));
  return rows.map((p) => ({ id: p.id, match: p.match, location: p.location, position: p.position }));
}

// Replaces the school's whole list; array order is the position.
export async function saveLocationPresets(list: { match: string; location: string }[]): Promise<LocationPreset[]> {
  const supabase = await createClient();
  const rows = must(await supabase.rpc("save_location_presets", { p_presets: list.map((p) => ({ match: p.match, location: p.location })) }));
  return rows.map((p) => ({ id: p.id, match: p.match, location: p.location, position: p.position }));
}
