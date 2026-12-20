import { timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendPromoted } from "@/features/reminders/send-promoted";
import * as webpush from "web-push";
import { createAdminClient } from "@/lib/supabase/admin";
import { dueKind, isQuietHour, reminderText, reminderUrl } from "@/features/reminders/due";

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

// Hourly, from pg_cron through pg_net. Sends the 24 hour and 2 hour reminders for confirmed signups, and "you got a spot" to the newly promoted, once each.
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("x-cron-secret") ?? "";
  if (!secret || !same(given, secret)) return new Response("Forbidden", { status: 403 });

  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  // The subject only identifies the sender to push services, so the app's own origin is a correct default.
  const subject = process.env.VAPID_SUBJECT || new URL(req.url).origin;
  if (!pub || !priv) return new Response("Push not configured", { status: 503 });
  webpush.setVapidDetails(subject, pub, priv);

  const db = createAdminClient();
  // The generated types predate the push tables, so these two are reached through an untyped client.
  const loose = db as unknown as SupabaseClient;
  const now = new Date();
  const horizon = new Date(now.getTime() + 24 * 3_600_000).toISOString();
  await sendPromoted(loose, now);

  const { data: signups, error } = await db
    .from("signups")
    .select("id, person_id, created_at, shifts!inner(id, starts_at, events!inner(title, location, archived_at, schools!inner(timezone)))")
    .eq("state", "active")
    .eq("slot", "confirmed")
    .gt("shifts.starts_at", now.toISOString())
    .lte("shifts.starts_at", horizon);
  if (error) return new Response("Query failed", { status: 500 });

  const due = (signups ?? [])
    .filter((s) => !s.shifts.events.archived_at)
    .map((s) => ({ s, kind: dueKind(new Date(s.shifts.starts_at), new Date(s.created_at), now) }))
    .filter((x) => x.kind !== null && !isQuietHour(now, x.s.shifts.events.schools.timezone));
  if (due.length === 0) return Response.json({ due: 0, sent: 0 });

  type Sub = { id: string; person_id: string; endpoint: string; p256dh: string; auth: string };
  const { data: subs } = await loose
    .from("push_subscriptions")
    .select("id, person_id, endpoint, p256dh, auth")
    .in("person_id", [...new Set(due.map((d) => d.s.person_id))]);
  const byPerson = new Map<string, NonNullable<typeof subs>>();
  ((subs ?? []) as Sub[]).forEach((x) => byPerson.set(x.person_id, [...(byPerson.get(x.person_id) ?? []), x]));

  let sent = 0;
  for (const { s, kind } of due) {
    const devices = byPerson.get(s.person_id);
    if (!devices?.length || !kind) continue;

    // The primary key makes this claim atomic, so two overlapping runs cannot both send.
    const { data: claimed } = await loose
      .from("reminder_sends")
      .upsert({ signup_id: s.id, kind }, { onConflict: "signup_id,kind", ignoreDuplicates: true })
      .select("signup_id");
    if (!claimed?.length) continue;

    const ev = s.shifts.events;
    const text = reminderText(kind, ev.title, new Date(s.shifts.starts_at), now, ev.schools.timezone, ev.location || undefined);
    const payload = JSON.stringify({ ...text, url: reminderUrl(s.shifts.id), tag: `${s.id}-${kind}` });

    let delivered = 0;
    let retryable = false;
    for (const d of devices) {
      try {
        await webpush.sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, payload, { TTL: 3600 });
        delivered++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) await loose.from("push_subscriptions").delete().eq("id", d.id);
        else retryable = true;
      }
    }
    if (delivered > 0) sent++;
    else if (retryable) await loose.from("reminder_sends").delete().eq("signup_id", s.id).eq("kind", kind);
  }
  return Response.json({ due: due.length, sent });
}
