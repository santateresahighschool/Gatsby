"use server";

import { createHash } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { untypedRpc } from "./untyped-rpc";
import { landing } from "./claim";
import { requestHost } from "./host";
import { addressUrl, cookieDomain } from "@/lib/school-address";
import { passedChallenge } from "./challenge";
import { cleanCode, cleanNext, looksLikeEmail, normalizeEmail, signInHref } from "./email";

export async function signInWithGoogle(next?: string) {
  const h = await headers();
  const here = await requestHost();
  // Google always returns to the apex, so Supabase's redirect list needs one address, not one per school; landing() then moves them to their subdomain.
  const base = here.root ? addressUrl(here.host, here.root, null, "", here.proto) : null;
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  // The path rides in a short cookie, not the redirect URL, so Supabase's redirect allow-list stays exact. It spans the subdomains because Google returns through the apex.
  const path = cleanNext(next);
  if (path) (await cookies()).set("gatsby-next", path, { path: "/auth", domain: cookieDomain(here.root, host), maxAge: 600, httpOnly: true, sameSite: "lax", secure: proto === "https" });
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${base ?? `${proto}://${host}`}/auth/callback` },
  });
  if (error || !data.url) redirect("/not-on-roster?why=error");
  redirect(data.url);
}

// A form may carry a `next` path (the start page does), so signing out to switch accounts returns to sign-in with that intent kept.
export async function signOut(form?: FormData) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  // Signing out lands on the sign-in screen, where picking another account is one tap away (#17).
  redirect(signInHref(String(form?.get("next") ?? ""), form?.get("notice") === "personal" ? "personal" : undefined));
}

export type SendResult =
  | { ok: true }
  | { ok: false; reason: "invalid" | "challenge" | "domain_not_allowed" | "disabled" | "throttled" | "send_failed"; retryAt?: string };

type Check = { status: "ok" | "domain_not_allowed" | "disabled" | "throttled"; retry_at?: string };

// Asks the database whether this address may get a code, then has Supabase email it.
export async function sendCode(rawEmail: string, challenge?: string): Promise<SendResult> {
  const email = normalizeEmail(String(rawEmail ?? ""));
  if (!looksLikeEmail(email)) return { ok: false, reason: "invalid" };
  if (!(await passedChallenge(challenge))) return { ok: false, reason: "challenge" };

  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "unknown";
  const ipHash = createHash("sha256").update(`gatsby:${ip}`).digest("hex");

  // Service role only (ADR 0061): the hash must come from the address this server saw, not from the browser.
  // A failed precheck (or a missing service key on a preview) is skipped and Supabase's own limits apply, so sign-in never hinges on it.
  const check = await Promise.resolve()
    .then(() => untypedRpc<Check>(createAdminClient() as never, "sign_in_check", { p_email: email, p_ip_hash: ipHash }))
    .catch(() => ({ data: null, error: true }));
  if (!check.error && check.data && check.data.status !== "ok") {
    return { ok: false, reason: check.data.status, retryAt: check.data.retry_at };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
  if (error) return { ok: false, reason: error.status === 429 ? "throttled" : "send_failed" };
  return { ok: true };
}

// Checks the six digits. A right code redirects; a wrong or expired one comes back as a result; a rate limit or server error comes back as throttled or failed and is not a wrong guess.
export async function verifyCode(rawEmail: string, rawCode: string, next?: string): Promise<{ ok: false; reason: "wrong" | "failed" | "throttled" }> {
  const email = normalizeEmail(String(rawEmail ?? ""));
  const token = cleanCode(String(rawCode ?? ""));
  if (!looksLikeEmail(email) || token.length !== 6) return { ok: false, reason: "wrong" };

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error) {
    // Only a real mismatch counts as a miss; rate limits and server trouble say nothing about the code.
    if (error.status === 429) return { ok: false, reason: "throttled" };
    return { ok: false, reason: error.status && error.status >= 500 ? "failed" : "wrong" };
  }
  redirect(await landing(next));
}

// Opens one of the login's schools, or joins the one it picked from its domain's list.
export async function pickSchool(schoolId: string) {
  redirect(await landing(null, String(schoolId ?? "")));
}
