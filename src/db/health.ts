// Is the database answering? One cheap read through the public RPC the proxy already uses, with no cookies and no session (ADR 0062).
import "server-only";
import { createClient } from "@supabase/supabase-js";

export async function pingDb(): Promise<boolean> {
  try {
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
    // A valid, unclaimed-looking slug makes Postgres check the schools table; 'free' or 'taken' both mean the database answered.
    const { data, error } = await supabase.rpc("school_slug_status" as never, { p_slug: "health-check" } as never).abortSignal(AbortSignal.timeout(4000));
    return !error && (data === "free" || data === "taken");
  } catch {
    // A throw (network, abort, bad env) is the same answer as an error: not healthy.
    return false;
  }
}
