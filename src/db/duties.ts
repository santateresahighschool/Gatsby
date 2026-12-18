import "server-only";
import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requirePerson } from "@/features/auth/session";
import { createClient } from "@/lib/supabase/server";
import { addDays, local } from "@/lib/time";

// Staff home reads (ADR 0030). Every read is date-scoped; nothing loads the whole year.
// The generated types predate open_staff_shifts, staff_on_night and staff_alerts, so these go through an untyped client.

export type Slot = "confirmed" | "waitlist";
export type OpenShift = {
  id: string; eventId: string; title: string; role: string; location: string;
  date: string; start: string; end: string; startsAt: string;
  capacity: number; filled: number; waitlist: number; paid: boolean; hours: number | null; closed: boolean;
  mine: { id: string; slot: Slot; position: number | null } | null; clash: string | null;
};
export type Duty = {
  id: string; shiftId: string; slot: Slot; claimedAt: string; title: string; role: string; location: string;
  date: string; start: string; end: string; startsAt: string; paid: boolean;
  // Dropped this shift before: the five-minute grace no longer applies (mirrors _staff_late).
  redrop: boolean;
};
export type StaffAlert = { id: string; name: string; role: string; title: string; startsAt: string; reason: string };

const ctx = cache(async () => {
  const [person, supabase] = await Promise.all([requirePerson(), createClient()]);
  const { data: school } = await supabase.from("schools").select("timezone, settings").eq("id", person.school_id).single();
  if (!school) throw new Error("school_not_found");
  const settings = (school.settings ?? {}) as Record<string, unknown>;
  const cutoff = Number(settings["staff.drop_cutoff_hours"] ?? 48);
  return { person, db: supabase as unknown as SupabaseClient, tz: school.timezone, cutoffHours: cutoff };
});

export const dropCutoffHours = async () => (await ctx()).cutoffHours;

type OpenRow = {
  shift_id: string; event_id: string; event_title: string; role_name: string | null; location: string;
  starts_at: string; ends_at: string; capacity: number; confirmed_count: number; waitlist_count: number;
  pay: string; fixed_hours: number | null; closed: boolean;
  mine_signup_id: string | null; mine_slot: Slot | null; mine_position: number | null; clash_title: string | null;
};

// Open staff and both shifts from `from` through `to` (school-local dates). Raises not_staff for anyone else.
export async function getOpenStaffShifts(from: string, to: string): Promise<OpenShift[]> {
  const { db, tz } = await ctx();
  const { data, error } = await db.rpc("open_staff_shifts", { p_from: from, p_to: to });
  if (error) throw new Error(error.message);
  return (data as OpenRow[]).map((r) => {
    const a = local(r.starts_at, tz);
    return {
      id: r.shift_id, eventId: r.event_id, title: r.event_title, role: r.role_name ?? r.event_title, location: r.location,
      date: a.date, start: a.time, end: local(r.ends_at, tz).time, startsAt: r.starts_at,
      capacity: r.capacity, filled: r.confirmed_count, waitlist: r.waitlist_count, paid: r.pay === "paid",
      hours: r.fixed_hours === null ? null : Number(r.fixed_hours), closed: r.closed,
      mine: r.mine_signup_id ? { id: r.mine_signup_id, slot: r.mine_slot!, position: r.mine_position } : null,
      clash: r.clash_title,
    };
  });
}

// One shift for /duties/s/[id]: "students" when it is not a staff shift, null when it is gone or past.
export async function getStaffShift(id: string): Promise<OpenShift | "students" | null> {
  const { db, tz } = await ctx();
  const { data } = await db.from("shifts").select("starts_at, audience").eq("id", id).maybeSingle();
  if (!data) return null;
  if (data.audience === "students") return "students";
  const day = local(data.starts_at, tz).date;
  return (await getOpenStaffShifts(day, day)).find((s) => s.id === id) ?? null;
}

type DutyRow = {
  id: string; shift_id: string; slot: Slot; created_at: string;
  shifts: { starts_at: string; ends_at: string; role_name: string | null; pay: string; location: string | null; events: { title: string; location: string } };
};

// The caller's own active signups whose shift starts between `from` and `to` (school-local dates), soonest first.
export async function getMyDuties(from: string, to: string): Promise<Duty[]> {
  const { db, tz, person } = await ctx();
  const lo = new Date(`${from}T00:00:00Z`);
  const hi = new Date(`${addDays(to, 1)}T00:00:00Z`);
  // A day of slack each way covers any timezone; the exact window is applied after converting to school time.
  lo.setUTCDate(lo.getUTCDate() - 1);
  hi.setUTCDate(hi.getUTCDate() + 1);
  const { data, error } = await db
    .from("signups")
    .select("id, shift_id, slot, created_at, shifts!inner(starts_at, ends_at, role_name, pay, location, cancelled_at, events(title, location))")
    .eq("person_id", person.id)
    .eq("state", "active")
    .is("shifts.cancelled_at", null)
    .gte("shifts.starts_at", new Date(Math.max(lo.getTime(), Date.now())).toISOString())
    .lt("shifts.starts_at", hi.toISOString());
  if (error) throw new Error(error.message);
  const rows = data as unknown as DutyRow[];
  const { data: gone } = rows.length
    ? await db.from("signups").select("shift_id").eq("person_id", person.id).eq("state", "cancelled").in("shift_id", rows.map((r) => r.shift_id))
    : { data: [] };
  const dropped = new Set(((gone ?? []) as { shift_id: string }[]).map((g) => g.shift_id));
  return rows
    .map((r) => {
      const a = local(r.shifts.starts_at, tz);
      return {
        id: r.id, shiftId: r.shift_id, slot: r.slot, claimedAt: r.created_at, title: r.shifts.events.title,
        role: r.shifts.role_name ?? r.shifts.events.title, location: r.shifts.location || r.shifts.events.location,
        date: a.date, start: a.time, end: local(r.shifts.ends_at, tz).time, startsAt: r.shifts.starts_at, paid: r.shifts.pay === "paid",
        redrop: dropped.has(r.shift_id),
      };
    })
    .filter((d) => d.date >= from && d.date <= to)
    .sort((x, y) => x.startsAt.localeCompare(y.startsAt));
}

// Staff on the same night as a shift, "First L." only; never students.
export async function getStaffOnNight(shiftId: string): Promise<{ name: string; role: string }[]> {
  const { db } = await ctx();
  const { data } = await db.rpc("staff_on_night", { p_shift: shiftId });
  return ((data ?? []) as { name: string; role_name: string | null }[]).map((r) => ({ name: r.name, role: r.role_name ?? "" }));
}

// Late drops the admins have not seen yet, newest first (admins only, by RLS).
export async function getStaffAlerts(): Promise<StaffAlert[]> {
  const { db } = await ctx();
  const { data } = await db
    .from("staff_alerts")
    .select("id, reason, people!staff_alerts_person_id_fkey(full_name), shifts(starts_at, role_name, events(title))")
    .is("seen_at", null)
    .is("withdrawn_at", null)
    .order("created_at", { ascending: false })
    .limit(20);
  type Row = { id: string; reason: string; people: { full_name: string }; shifts: { starts_at: string; role_name: string | null; events: { title: string } } };
  return ((data ?? []) as unknown as Row[]).map((r) => ({
    id: r.id, name: r.people.full_name, role: r.shifts.role_name ?? r.shifts.events.title, title: r.shifts.events.title,
    startsAt: r.shifts.starts_at, reason: r.reason,
  }));
}
