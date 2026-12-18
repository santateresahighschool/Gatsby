import { createClient } from "@/lib/supabase/server";
import { buildIcs } from "@/features/reminders/ics";

// The id is the student's own signup id, or the id of a shift they are signed up for.
// Row level security already limits signups to the caller; the person check also keeps teachers out of this route.
export async function GET(_req: Request, ctx: { params: Promise<{ signupId: string }> }) {
  const { signupId } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(signupId)) return new Response("Not found", { status: 404 });

  const supabase = await createClient();
  const { data: me } = await supabase.rpc("current_person_id");
  if (!me) return new Response("Sign in first", { status: 401 });

  const { data: rows } = await supabase
    .from("signups")
    .select("id, slot, shifts!inner(starts_at, ends_at, events!inner(title, location))")
    .eq("person_id", me)
    .eq("state", "active")
    .or(`id.eq.${signupId},shift_id.eq.${signupId}`)
    .limit(1);
  const row = rows?.[0];
  if (!row) return new Response("Not found", { status: 404 });
  if (row.slot !== "confirmed") return new Response("Not confirmed yet", { status: 409 });

  const shift = row.shifts;
  const ics = buildIcs({
    uid: row.id,
    title: shift.events.title,
    location: shift.events.location || undefined,
    startsAt: new Date(shift.starts_at),
    endsAt: new Date(shift.ends_at),
  });
  return new Response(ics, {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": 'attachment; filename="gatsby-shift.ics"',
      "cache-control": "private, no-store",
    },
  });
}
