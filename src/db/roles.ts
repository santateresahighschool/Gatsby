// Roles, nights, series and templates (ADR 0026). Every call acts as the signed-in teacher; Postgres decides what is allowed and each write is one undoable batch.
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/types";
import type { BatchResult } from "./types";

export type Audience = "students" | "staff" | "both";
export type Pay = "unpaid" | "paid";
export type RoleDraft = { roleName: string; quantity: number; start: string; end: string; audience: Audience; pay: Pay; accountCode?: string; fixedHours?: number };
// Weekdays are ISO: Monday 1 to Sunday 7. Dates are YYYY-MM-DD and times HH:MM in the school's timezone.
export type NightDraft = { title: string; date: string; location: string; roles: RoleDraft[]; series?: { weekdays: number[]; until: string }; templateId?: string };
export type SeriesDay = { date: string; status: "ok" | "skipped" | "minimum_day" };
// start and end of each role are minutes from the night's start time, kept raw so a template can be re-anchored to any start.
export type RoleOffset = Omit<RoleDraft, "start" | "end"> & { start: number; end: number };
export type Template = { id: string; name: string; startTime: string; location?: string; weekdays?: number[]; roles: RoleDraft[]; offsets: RoleOffset[] };

const must = <T>(r: { data: T | null; error: { message: string } | null }): T => {
  if (r.error || r.data === null) throw new Error(r.error?.message ?? "no_data");
  return r.data;
};

const clock = (minutes: number) => {
  const m = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};
const minutesOf = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

export const roleJson = (r: RoleDraft): Json => ({
  role_name: r.roleName,
  quantity: r.quantity,
  start: r.start,
  end: r.end,
  audience: r.audience,
  pay: r.pay,
  ...(r.accountCode ? { account_code: r.accountCode } : {}),
  ...(r.fixedHours ? { fixed_hours: r.fixedHours } : {}),
});

type RoleRow = { role_name?: string; quantity?: number; start: number; end: number; audience?: Audience; pay?: Pay; account_code?: string; fixed_hours?: number };

export async function createNight(d: NightDraft): Promise<{ eventId: string; shiftIds: string[] }> {
  const supabase = await createClient();
  const res = must(
    await supabase.rpc("create_night", {
      p_batch_id: crypto.randomUUID(),
      p_title: d.title,
      p_date: d.date,
      p_location: d.location,
      p_roles: d.roles.map(roleJson),
      ...(d.series ? { p_weekdays: d.series.weekdays, p_until: d.series.until } : {}),
    }),
  ) as { event_id: string; shift_ids: string[] };
  return { eventId: res.event_id, shiftIds: res.shift_ids };
}

export async function previewSeries(weekdays: number[], from: string, until: string): Promise<SeriesDay[]> {
  const supabase = await createClient();
  const rows = must(await supabase.rpc("series_preview", { p_weekdays: weekdays, p_from: from, p_until: until }));
  return rows.map((r) => ({ date: r.on_date, status: r.status as SeriesDay["status"] }));
}

export async function duplicateEvent(eventId: string, date: string, start?: string): Promise<{ eventId: string }> {
  const supabase = await createClient();
  const res = must(await supabase.rpc("duplicate_event", { p_batch_id: crypto.randomUUID(), p_event_id: eventId, p_date: date, ...(start ? { p_start: start } : {}) })) as { event_id: string };
  return { eventId: res.event_id };
}

export async function listTemplates(): Promise<Template[]> {
  const supabase = await createClient();
  const rows = must(await supabase.from("shift_templates").select("id, name, roles, defaults").order("name"));
  return rows.map((t) => {
    const defaults = (t.defaults ?? {}) as { start_time?: string; location?: string; weekdays?: number[]; fixed_hours?: number };
    const startTime = defaults.start_time ?? "18:00";
    const base = minutesOf(startTime);
    const offsets = (t.roles as RoleRow[]).map((r): RoleOffset => ({
      roleName: r.role_name ?? "",
      quantity: r.quantity ?? 1,
      start: r.start,
      end: r.end,
      audience: r.audience ?? "students",
      pay: r.pay ?? "unpaid",
      ...(r.account_code ? { accountCode: r.account_code } : {}),
      ...((r.fixed_hours ?? defaults.fixed_hours) ? { fixedHours: r.fixed_hours ?? defaults.fixed_hours } : {}),
    }));
    return {
      id: t.id,
      name: t.name,
      startTime,
      location: defaults.location,
      weekdays: defaults.weekdays,
      offsets,
      roles: offsets.map((o): RoleDraft => ({ ...o, start: clock(base + o.start), end: clock(base + o.end) })),
    };
  });
}

export async function saveTemplate(eventId: string, name: string): Promise<{ id: string }> {
  const supabase = await createClient();
  return { id: must(await supabase.rpc("save_template", { p_event_id: eventId, p_name: name })) };
}

// Locations used before, the ones used with this title first, then the most used.
export async function recentLocations(title?: string): Promise<string[]> {
  const supabase = await createClient();
  const rows = must(await supabase.from("recent_locations").select("title, location, uses, last_used"));
  const want = title?.trim().toLowerCase();
  const score = (r: (typeof rows)[number]) => (want && r.title?.toLowerCase() === want ? 1_000_000 : 0) + (r.uses ?? 0);
  const out: string[] = [];
  for (const r of [...rows].sort((a, b) => score(b) - score(a) || (b.last_used ?? "").localeCompare(a.last_used ?? ""))) {
    if (r.location && !out.includes(r.location)) out.push(r.location);
  }
  return out.slice(0, 8);
}

export async function grantHours(
  batchId: string,
  personIds: string[],
  hours: number,
  reason: string,
  opts: { kind?: "manual" | "stipend"; pay?: Pay; accountCode?: string; effectiveOn?: string } = {},
): Promise<BatchResult> {
  const supabase = await createClient();
  return must(
    await supabase.rpc("bulk_add_hours", {
      p_batch_id: batchId,
      p_person_ids: personIds,
      p_hours: hours,
      p_reason: reason,
      ...(opts.kind ? { p_kind: opts.kind } : {}),
      ...(opts.pay ? { p_pay: opts.pay } : {}),
      ...(opts.accountCode ? { p_account_code: opts.accountCode } : {}),
      ...(opts.effectiveOn ? { p_effective_on: opts.effectiveOn } : {}),
    }),
  ) as BatchResult;
}

export async function cancelShift(batchId: string, shiftId: string, reason: string, creditPresent: boolean): Promise<BatchResult> {
  const supabase = await createClient();
  return must(await supabase.rpc("cancel_shift", { p_batch_id: batchId, p_shift_id: shiftId, p_reason: reason, p_credit_present: creditPresent })) as BatchResult;
}
