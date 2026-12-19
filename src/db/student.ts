// Small, date-scoped reads for the student's own check-in, so /check-in and the Scan button never load every shift.
import "server-only";
import { cache } from "react";
import { getMe, requirePerson } from "@/features/auth/session";
import type { Visit } from "@/features/student/check-in-result";
import { createClient } from "@/lib/supabase/server";
import { local } from "@/lib/time";

const me = cache(async () => {
  const [person, supabase, mine] = await Promise.all([requirePerson(), createClient(), getMe()]);
  const school = mine?.school;
  if (!school) throw new Error("school_not_found");
  return { person, supabase, school };
});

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
export async function getMyCheckIn(): Promise<{ visit?: Visit; live?: string; liveId?: string; total: number; goal: number }> {
  const { person, supabase, school } = await me();
  const tz = school.timezone;
  const [sessions, hours, live] = await Promise.all([
    supabase
      .from("sessions")
      .select("checked_in_at, checked_out_at, shifts(starts_at, ends_at, events(title, location))")
      .eq("person_id", person.id)
      .order("checked_in_at", { ascending: false })
      .limit(10),
    supabase.from("person_hours").select("hours").eq("person_id", person.id).maybeSingle(),
    getMyLiveShift(),
  ]);
  const today = local(Date.now(), tz).date;
  const rows = ((sessions.data ?? []) as unknown as (Joined & { checked_in_at: string; checked_out_at: string | null })[]).filter(
    (s) => local(s.checked_in_at, tz).date === today,
  );
  const s = rows.find((x) => !x.checked_out_at) ?? rows[0];
  const visit: Visit | undefined = s && {
    title: s.shifts?.events?.title ?? "Shift",
    room: s.shifts?.events?.location ?? "",
    inTime: local(s.checked_in_at, tz).time,
    minutes: s.checked_out_at ? (new Date(s.checked_out_at).getTime() - new Date(s.checked_in_at).getTime()) / 60_000 : null,
  };
  return { visit, live: live?.title, liveId: live?.id, total: Number(hours.data?.hours ?? 0), goal: Number(school.hours_goal ?? 0) };
}

// TODO(F3): move onto call() and Result when core.ts lands.
export type Sent = { ok: true; id: string; createdAt: string } | { ok: false; message: string };

// "Request hours": hours earned outside a shift, waiting for a teacher. Postgres decides who may ask.
export async function requestHours(description: string, hours: number): Promise<Sent> {
  const { data, error } = await (await createClient()).rpc("request_hours", { p_description: description, p_hours: hours });
  return error || !data ? { ok: false, message: error?.message ?? "error" } : { ok: true, id: data.id, createdAt: data.created_at };
}

// "This is wrong": asks for the hours a shift should have earned, for a teacher to decide.
export async function disputeSignup(signupId: string, note: string): Promise<Sent> {
  const { data, error } = await (await createClient()).rpc("dispute_signup", { p_signup_id: signupId, p_note: note });
  return error || !data ? { ok: false, message: error?.message ?? "error" } : { ok: true, id: data.id, createdAt: data.created_at };
}
