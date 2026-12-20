import type { SupabaseClient } from "@supabase/supabase-js";
import * as webpush from "web-push";
import { PROMOTED_WINDOW, promotedDue, promotedText } from "./promoted";
import { isQuietHour, reminderUrl } from "./due";

type Sub = { id: string; person_id: string; endpoint: string; p256dh: string; auth: string };
type Row = {
  id: string;
  person_id: string;
  promoted_at: string | null;
  shifts: { id: string; starts_at: string; events: { title: string; location: string | null; archived_at: string | null; schools: { timezone: string } } };
};

// Pushes "You got a spot" to each student promoted off a waitlist in the last few hours, once per signup.
// The claim row in reminder_sends is the sent marker; a send that reached no device is released so the next run retries.
export async function sendPromoted(db: SupabaseClient, now: Date): Promise<number> {
  const since = new Date(now.getTime() - PROMOTED_WINDOW).toISOString();
  const { data, error } = await db
    .from("signups")
    .select("id, person_id, promoted_at, shifts!inner(id, starts_at, events!inner(title, location, archived_at, schools!inner(timezone)))")
    .eq("state", "active")
    .eq("slot", "confirmed")
    .gte("promoted_at", since)
    .gt("shifts.starts_at", now.toISOString());
  if (error || !data) return 0;

  const rows = (data as unknown as Row[]).filter((s) => !s.shifts.events.archived_at && promotedDue(s.promoted_at, new Date(s.shifts.starts_at), now, isQuietHour(now, s.shifts.events.schools.timezone)));
  if (rows.length === 0) return 0;

  const { data: subs } = await db.from("push_subscriptions").select("id, person_id, endpoint, p256dh, auth").in("person_id", [...new Set(rows.map((r) => r.person_id))]);
  const byPerson = new Map<string, Sub[]>();
  ((subs ?? []) as Sub[]).forEach((x) => byPerson.set(x.person_id, [...(byPerson.get(x.person_id) ?? []), x]));

  let sent = 0;
  for (const s of rows) {
    const devices = byPerson.get(s.person_id);
    if (!devices?.length) continue;
    const { data: claimed } = await db.from("reminder_sends").upsert({ signup_id: s.id, kind: "promoted" }, { onConflict: "signup_id,kind", ignoreDuplicates: true }).select("signup_id");
    if (!claimed?.length) continue;

    const ev = s.shifts.events;
    const text = promotedText(ev.title, new Date(s.shifts.starts_at), ev.schools.timezone, ev.location || undefined);
    const payload = JSON.stringify({ ...text, url: reminderUrl(s.shifts.id), tag: `${s.id}-promoted` });
    let delivered = 0;
    let retryable = false;
    for (const d of devices) {
      try {
        await webpush.sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, payload, { TTL: 3600 });
        delivered++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await db.from("push_subscriptions").delete().eq("id", d.id);
        else retryable = true;
      }
    }
    if (delivered > 0) sent++;
    else if (retryable) await db.from("reminder_sends").delete().eq("signup_id", s.id).eq("kind", "promoted");
  }
  return sent;
}
