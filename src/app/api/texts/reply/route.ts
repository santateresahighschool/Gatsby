import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseLeaveTime } from "@/features/texts/parse-time";
import { parseAnswer } from "@/features/texts/answer";
import { verifyReply } from "@/features/texts/verify";

const CONTROL = /^\s*(stop|stopall|unsubscribe|cancel|end|quit|start|yes|unstop|help)\s*[.!]*\s*$/i;
// STOP and HELP keep their meaning inside an assignment thread; a bare Yes there is an answer, not an opt-in.
const ALWAYS = /^\s*(stop|stopall|unsubscribe|cancel|end|quit|help)\s*[.!]*\s*$/i;
const ASSIGN_KINDS = new Set(["assigned", "assign_remind", "assign_start"]);
const fmt = (at: Date, tz: string) => new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" }).format(at);

type Ctx = { message_id: string; kind: string; checked_in_at: string | null; ends_at: string | null; timezone: string; title: string | null };

// Textbelt posts a student's reply here (replyWebhookUrl), signed with HMAC SHA-256 over timestamp + raw body.
export async function POST(req: Request) {
  const key = process.env.TEXTBELT_KEY;
  const raw = await req.text();
  const ok = verifyReply({
    key: key ?? "",
    timestamp: req.headers.get("x-textbelt-timestamp") ?? "",
    signature: req.headers.get("x-textbelt-signature") ?? "",
    body: raw,
  });
  if (!ok) return new Response("Forbidden", { status: 403 });

  let p: { textId?: string | number; fromNumber?: string; text?: string; data?: string };
  try {
    p = JSON.parse(raw);
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  const db = createAdminClient() as unknown as SupabaseClient;
  const text = String(p.text ?? "");
  const { data } = await db.rpc("texts_context", { p_data: p.data ?? "", p_text_id: String(p.textId ?? "") });
  const ctx = ((data ?? []) as Ctx[])[0];

  if (ctx && ASSIGN_KINDS.has(ctx.kind) && !ALWAYS.test(text)) {
    const answer = parseAnswer(text);
    if (!answer) {
      await db.rpc("texts_reply", { p_message_id: ctx.message_id, p_body: "Gatsby: reply Yes, No or Maybe." });
      return Response.json({ handled: "unparsed" });
    }
    const { data: r } = await db.rpc("assignment_text_answer", { p_message_id: ctx.message_id, p_from: p.fromNumber ?? "", p_answer: answer });
    const out = r as { ok: boolean; reply: string | null } | null;
    if (out?.reply) await db.rpc("texts_reply", { p_message_id: ctx.message_id, p_body: out.reply });
    return Response.json({ handled: out?.ok ? `assignment_${answer}` : "assignment_refused" });
  }

  if (CONTROL.test(text)) {
    const { data: verb } = await db.rpc("sms_inbound", { p_phone: p.fromNumber ?? "", p_body: text });
    if (verb === "help" && ctx) await db.rpc("texts_reply", { p_message_id: ctx.message_id, p_body: "Gatsby: shift reminders and check-out questions. Reply STOP to end texts." });
    return Response.json({ handled: verb });
  }
  if (!ctx || ctx.kind !== "checkout_ask" || !ctx.checked_in_at || !ctx.ends_at) return Response.json({ handled: "ignored" });

  const leave = parseLeaveTime(text, { now: new Date(), checkedInAt: new Date(ctx.checked_in_at), endsAt: new Date(ctx.ends_at), tz: ctx.timezone });
  const say = (body: string) => db.rpc("texts_reply", { p_message_id: ctx.message_id, p_body: body });
  if (!leave.ok) {
    await say(
      leave.reason === "unparsed"
        ? "Gatsby: I could not read that time. Reply like 4:30pm or an hour ago."
        : `Gatsby: that time is outside your shift. You checked in at ${fmt(new Date(ctx.checked_in_at), ctx.timezone)}. Reply with when you left.`,
    );
    return Response.json({ handled: leave.reason });
  }
  const { data: result } = await db.rpc("propose_checkout", { p_message_id: ctx.message_id, p_from: p.fromNumber ?? "", p_leave_at: leave.at.toISOString(), p_reply: text });
  if (result === "ok") await say(`Gatsby: got it, ${fmt(leave.at, ctx.timezone)}. Mr. Pham will confirm your hours.`);
  return Response.json({ handled: result });
}
