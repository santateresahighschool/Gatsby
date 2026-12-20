// Small, date-scoped reads for the student's own check-in, so /check-in and the Scan button never load every shift.
import "server-only";
import { cache } from "react";
import { getMe, homeFor, requirePerson } from "@/features/auth/session";
import { untypedRpc } from "@/features/auth/untyped-rpc";
import type { NextShift, Visit } from "@/features/student/check-in-result";
import { createClient } from "@/lib/supabase/server";
import { clock, local } from "@/lib/time";

const me = cache(async () => {
  const [person, supabase, mine] = await Promise.all([requirePerson(), createClient(), getMe()]);
  const school = mine?.school;
  if (!school) throw new Error("school_not_found");
  return { person, supabase, school };
});

// The class period and live groups I picked at join, as the one line the Account sheet shows. Students read only their own rows.
export const getMyGroups = cache(async (): Promise<string[]> => {
  const { person, supabase } = await me();
  const { data } = await supabase.from("group_members" as never).select("groups(name, archived_at)").eq("person_id", person.id).limit(20);
  const rows = (data ?? []) as unknown as { groups: { name: string; archived_at: string | null } | null }[];
  return rows.flatMap((r) => (r.groups && !r.groups.archived_at ? [r.groups.name] : [])).sort((a, b) => a.localeCompare(b));
});

// Fixes my own grade through set_my_grade, which only ever touches my row.
export async function setMyGrade(grade: number): Promise<{ ok: true } | { ok: false; code: string }> {
  const { supabase } = await me();
  const r = await untypedRpc<number>(supabase as never, "set_my_grade", { p_grade: grade });
  return r.error ? { ok: false, code: (r.error as { message?: string }).message ?? "error" } : { ok: true };
}

type Joined = { shifts: { id?: string; starts_at: string; ends_at: string; events: { title: string; location: string } | null } | null };

// A confirmed shift of mine whose check-in window is open right now: from "Check-in opens" minutes before start to the end.
export const getMyLiveShift = cache(async (): Promise<{ id?: string; title: string } | undefined> => {
  const { person, supabase, school } = await me();
  const now = Date.now();
  const opensBy = new Date(now + Number(school.checkin_opens_minutes ?? 0) * 60_000).toISOString();
  const { data } = await supabase
    .from("signups")
    .select("shifts!inner(id, starts_at, ends_at, events(title, location))")
    .eq("person_id", person.id)
    .eq("state", "active")
    .eq("slot", "confirmed")
    .lte("shifts.starts_at", opensBy)
    .gt("shifts.ends_at", new Date(now).toISOString());
  const rows = (data ?? []) as unknown as Joined[];
  const first = rows.filter((r) => r.shifts).sort((a, b) => a.shifts!.starts_at.localeCompare(b.shifts!.starts_at))[0];
  return first && { id: first.shifts?.id, title: first.shifts?.events?.title ?? "Shift" };
});

// My open session from today, else my latest session today, plus this term's total.
export async function getMyCheckIn(): Promise<{ visit?: Visit; live?: string; liveId?: string; next?: NextShift; total: number; goal: number; who: { name: string; email: string }; role: string; home: string }> {
  const { person, supabase, school } = await me();
  const tz = school.timezone;
  const opensMin = Number(school.checkin_opens_minutes ?? 0);
  const now = Date.now();
  const [sessions, hours, live, later] = await Promise.all([
    supabase
      .from("sessions")
      .select("checked_in_at, checked_out_at, shifts(id, starts_at, ends_at, events(title, location))")
      .eq("person_id", person.id)
      .order("checked_in_at", { ascending: false })
      .limit(10),
    supabase.from("person_hours").select("hours").eq("person_id", person.id).maybeSingle(),
    getMyLiveShift(),
    // My soonest confirmed shift that has not opened for check-in yet, so a too-early scan can say when it will.
    supabase
      .from("signups")
      .select("shifts!inner(starts_at, ends_at, events(title, location))")
      .eq("person_id", person.id)
      .eq("state", "active")
      .eq("slot", "confirmed")
      .gt("shifts.starts_at", new Date(now + opensMin * 60_000).toISOString())
      .lt("shifts.starts_at", new Date(now + 24 * 3_600_000).toISOString()),
  ]);
  const today = local(now, tz).date;
  const soonest = ((later.data ?? []) as unknown as Joined[])
    .filter((r) => r.shifts && local(r.shifts.starts_at, tz).date === today)
    .sort((a, b) => a.shifts!.starts_at.localeCompare(b.shifts!.starts_at))[0]?.shifts;
  const next: NextShift | undefined = soonest
    ? { title: soonest.events?.title ?? "Shift", opens: clock(local(new Date(soonest.starts_at).getTime() - opensMin * 60_000, tz).time, true) }
    : undefined;
  const rows = ((sessions.data ?? []) as unknown as (Joined & { checked_in_at: string; checked_out_at: string | null })[]).filter(
    (s) => local(s.checked_in_at, tz).date === today,
  );
  const s = rows.find((x) => !x.checked_out_at) ?? rows[0];
  const visit: Visit | undefined = s && {
    shiftId: s.shifts?.id,
    title: s.shifts?.events?.title ?? "Shift",
    room: s.shifts?.events?.location ?? "",
    inTime: local(s.checked_in_at, tz).time,
    minutes: s.checked_out_at ? (new Date(s.checked_out_at).getTime() - new Date(s.checked_in_at).getTime()) / 60_000 : null,
  };
  return { visit, live: live?.title, liveId: live?.id, next, total: Number(hours.data?.hours ?? 0), goal: Number(school.hours_goal ?? 0), who: { name: person.full_name, email: person.email }, role: person.role, home: homeFor(person) };
}

// TODO(F3): move onto call() and Result when core.ts lands.
export type Sent = { ok: true; id: string; createdAt: string } | { ok: false; message: string };

// "Request hours": hours earned outside a shift, waiting for a teacher. Postgres decides who may ask.
export async function requestHours(description: string, hours: number, requestId: string): Promise<Sent> {
  const { data, error } = await (await createClient()).rpc("request_hours", { p_description: description, p_hours: hours, p_request_id: requestId });
  return error || !data ? { ok: false, message: error?.message ?? "error" } : { ok: true, id: data.id, createdAt: data.created_at };
}

// "This is wrong": asks for the hours a shift should have earned, for a teacher to decide.
export async function disputeSignup(signupId: string, note: string): Promise<Sent> {
  const { data, error } = await (await createClient()).rpc("dispute_signup", { p_signup_id: signupId, p_note: note });
  return error || !data ? { ok: false, message: error?.message ?? "error" } : { ok: true, id: data.id, createdAt: data.created_at };
}
