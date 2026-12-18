// @ts-expect-error Node's test runner needs the extension that tsc does not allow
import { textBody } from "./rules.ts";

export type Sent =
  | { kind: "sent"; textId: string }
  | { kind: "out_of_quota" }
  | { kind: "rejected"; error: string }
  | { kind: "network"; error: string };

type Args = { key: string; phone: string; body: string; webhookData: string; replyWebhookUrl: string; dryRun?: boolean; fetch?: typeof fetch };

// One text through Textbelt. Form-encoded, because multipart is rejected. Out of quota is its own outcome so the caller can hold the message instead of burning a retry.
export async function sendText(a: Args): Promise<Sent> {
  let message: string;
  try {
    message = textBody(a.body);
  } catch (e) {
    return { kind: "rejected", error: e instanceof Error ? e.message : "bad_body" };
  }
  const form = new URLSearchParams({
    phone: a.phone,
    message,
    key: a.dryRun ? `${a.key}_test` : a.key,
    sender: "Gatsby",
    replyWebhookUrl: a.replyWebhookUrl,
    webhookData: a.webhookData,
  });
  try {
    const res = await (a.fetch ?? fetch)("https://textbelt.com/text", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: form,
    });
    const j = (await res.json()) as { success?: boolean; textId?: string | number; error?: string; quotaRemaining?: number };
    if (j.success) return { kind: "sent", textId: String(j.textId ?? "") };
    if (/out of quota/i.test(j.error ?? "")) return { kind: "out_of_quota" };
    return { kind: "rejected", error: j.error ?? "rejected" };
  } catch (e) {
    return { kind: "network", error: e instanceof Error ? e.message : "network" };
  }
}
