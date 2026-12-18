"use server";

import { claimAndRoute } from "./claim";
import { safeNext } from "./email";
import { emailFromCredential, fallbackUrl } from "./google-error";
import { createClient } from "@/lib/supabase/server";

// Exchanges the Google ID token from the on-page button for a Supabase session, then applies the same roster check and routing as the redirect flow.
export async function signInWithIdToken(token: string, nonce: string, next?: string | null): Promise<{ to: string }> {
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithIdToken({ provider: "google", token, nonce });
    if (error) return { to: fallbackUrl("failed", emailFromCredential(token), next) };
    return { to: safeNext(next, await claimAndRoute()) };
  } catch (e) {
    // Next's redirect() throws; let that through.
    if (e && typeof e === "object" && "digest" in e) throw e;
    return { to: fallbackUrl("failed", emailFromCredential(token), next) };
  }
}
