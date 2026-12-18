import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

type Body = { endpoint?: string; keys?: { p256dh?: string; auth?: string } };

// The generated types predate the push tables, so this client is untyped.
const admin = () => createAdminClient() as unknown as SupabaseClient;

async function whoAmI() {
  const supabase = await createClient();
  const { data } = await supabase.rpc("current_person_id");
  return data ?? null;
}

// Saves this browser for the signed-in student. A shared phone that moves between students moves with them.
export async function POST(req: Request) {
  const me = await whoAmI();
  if (!me) return new Response("Sign in first", { status: 401 });
  const body = (await req.json().catch(() => ({}))) as Body;
  const { endpoint, keys } = body;
  if (!endpoint?.startsWith("https://") || !keys?.p256dh || !keys.auth) return new Response("Bad subscription", { status: 400 });

  const { error } = await admin()
    .from("push_subscriptions")
    .upsert(
      { person_id: me, endpoint, p256dh: keys.p256dh, auth: keys.auth, user_agent: req.headers.get("user-agent")?.slice(0, 200) ?? null },
      { onConflict: "endpoint" },
    );
  if (error) return new Response("Could not save", { status: 500 });
  return Response.json({ ok: true });
}

export async function DELETE(req: Request) {
  const me = await whoAmI();
  if (!me) return new Response("Sign in first", { status: 401 });
  const { endpoint } = (await req.json().catch(() => ({}))) as Body;
  if (!endpoint) return new Response("Bad request", { status: 400 });
  await admin().from("push_subscriptions").delete().eq("endpoint", endpoint).eq("person_id", me);
  return Response.json({ ok: true });
}
