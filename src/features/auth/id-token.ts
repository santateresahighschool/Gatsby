"use server";

import { claimAndRoute } from "./claim";
import { createClient } from "@/lib/supabase/server";

// Exchanges the Google ID token from the on-page button for a Supabase session, then applies the same roster check and routing as the redirect flow.
export async function signInWithIdToken(token: string, nonce: string): Promise<{ to: string }> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithIdToken({ provider: "google", token, nonce });
  if (error) return { to: "/not-on-roster?why=error" };
  return { to: await claimAndRoute() };
}
