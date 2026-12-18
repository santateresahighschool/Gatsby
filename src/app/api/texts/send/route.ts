import { timingSafeEqual } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendText, type Sent } from "@/features/texts/textbelt";

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

// Every minute, from pg_cron through pg_net. Claims what is due (after its 6 second undo window, inside 8 am to 9 pm in each school's own zone, which claim_messages enforces)
// and sends it through Textbelt. Out of quota holds the message without counting an attempt.
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !same(req.headers.get("x-cron-secret") ?? "", secret)) return new Response("Forbidden", { status: 403 });
  const key = process.env.TEXTBELT_KEY;
  if (!key) return new Response("Texts not configured", { status: 503 });
  const replyUrl = process.env.TEXTS_REPLY_URL ?? new URL("/api/texts/reply", req.url).toString();

  const db = createAdminClient() as unknown as SupabaseClient;

  // Held messages come back only once Textbelt reports credit again.
  const { count } = await db.from("outbound_messages").select("id", { count: "exact", head: true }).eq("status", "held");
  if (count) {
    const q = (await fetch(`https://textbelt.com/quota/${key}`).then((r) => r.json()).catch(() => null)) as { quotaRemaining?: number } | null;
    if ((q?.quotaRemaining ?? 0) > 0) await db.rpc("release_held_messages");
  }

  const { data } = await db.rpc("claim_messages", { p_limit: 30 });
  const batch = (data ?? []) as { id: string; phone: string; body: string }[];
  let sent = 0;
  let held = 0;
  for (const m of batch) {
    if (held) {
      await db.rpc("hold_message", { p_id: m.id });
      continue;
    }
    const r = await sendText({ key, phone: m.phone, body: m.body, webhookData: m.id, replyWebhookUrl: replyUrl, dryRun: process.env.TEXTBELT_DRY_RUN === "1" }).catch(
      (e): Sent => ({ kind: "rejected", error: e instanceof Error ? e.message : "send_failed" }),
    );
    if (r.kind === "sent") {
      sent++;
      await db.rpc("finish_message", { p_id: m.id, p_ok: true, p_provider_id: r.textId });
    } else if (r.kind === "out_of_quota") {
      held++;
      await db.rpc("hold_message", { p_id: m.id });
    } else {
      await db.rpc("finish_message", { p_id: m.id, p_ok: false, p_error: r.error });
    }
  }
  return Response.json({ claimed: batch.length, sent, held });
}
