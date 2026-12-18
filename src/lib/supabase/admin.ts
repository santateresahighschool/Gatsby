import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./types";

// Bypasses RLS. Server-only, for the seeded demo before real sign-in lands and for trusted jobs.
export function createAdminClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
