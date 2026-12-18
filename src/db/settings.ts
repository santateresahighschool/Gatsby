import "server-only";
import { getPerson } from "@/features/auth/session";
import { SETTINGS, defaultOf, type Json } from "@/features/settings/registry";
import { createClient } from "@/lib/supabase/server";

export type Settings = Record<string, Json>;
export type SettingsUsage = { waitlist: number | null; recurring: number | null; hour_requests: number | null };

const defaults = (): Settings => Object.fromEntries(SETTINGS.map((e) => [e.id, e.default]));

const COLUMNS = {
  "school.hours_goal": "hours_goal",
  "school.checkin_opens_minutes": "checkin_opens_minutes",
  "school.reminder_hour": "reminder_hour",
  "school.promotion_cutoff_minutes": "promotion_cutoff_minutes",
} as const;

// Every setting's value for the signed-in teacher's school: registry defaults, then the jsonb
// column, then the real columns. Tolerant of the migration not being applied yet: it falls back
// to defaults and never throws, so a deploy that lands first does not take the console down.
export async function getSettings(): Promise<Settings> {
  const out = defaults();
  try {
    const person = await getPerson();
    if (!person) return out;
    const supabase = await createClient();
    const { data } = await supabase.from("schools").select("*").eq("id", person.school_id).maybeSingle();
    if (!data) return out;
    const row = data as Record<string, unknown>;
    const json = row.settings;
    if (json && typeof json === "object" && !Array.isArray(json)) {
      for (const [k, v] of Object.entries(json as Record<string, Json>)) if (k in out && v !== null) out[k] = v;
    }
    for (const [id, col] of Object.entries(COLUMNS)) {
      const v = row[col];
      if (v !== undefined && v !== null) out[id] = Number(v);
    }
  } catch {
    // keep defaults
  }
  return out;
}

// The few switches a student may know about. Same tolerance as getSettings.
export async function getMyFlags(): Promise<Settings> {
  const out: Settings = {};
  for (const id of ["feature.leaderboard", "feature.ranks_to_students", "feature.hour_requests", "feature.waitlist"]) out[id] = defaultOf(id);
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("my_school_flags");
    if (!error && data && typeof data === "object" && !Array.isArray(data)) {
      for (const [k, v] of Object.entries(data as Record<string, Json>)) if (k in out && v !== null) out[k] = v;
    }
  } catch {
    // keep defaults
  }
  return out;
}

// How often each optional feature was used this term. null means unknown, which the page never calls unused.
export async function getSettingsUsage(): Promise<SettingsUsage> {
  const out: SettingsUsage = { waitlist: null, recurring: null, hour_requests: null };
  try {
    const supabase = await createClient();
    let since: string | null = null;
    const term = await supabase.rpc("current_term_id");
    if (!term.error && term.data) {
      const t = await supabase.from("terms").select("starts_on").eq("id", term.data).maybeSingle();
      since = t.data?.starts_on ?? null;
    }
    const count = async (q: PromiseLike<{ count: number | null; error: unknown }>) => {
      const r = await q;
      return r.error ? null : (r.count ?? 0);
    };
    const head = { count: "exact", head: true } as const;
    const w = supabase.from("signups").select("id", head).eq("slot", "waitlist");
    const s = supabase.from("shifts").select("id", head).not("series_id", "is", null);
    const h = supabase.from("hours_requests").select("id", head);
    [out.waitlist, out.recurring, out.hour_requests] = await Promise.all([
      count(since ? w.gte("created_at", since) : w),
      count(since ? s.gte("created_at", since) : s),
      count(since ? h.gte("created_at", since) : h),
    ]);
  } catch {
    // keep nulls
  }
  return out;
}
