import { createBrowserClient } from "@supabase/ssr";
import { cookieDomain } from "@/lib/school-address";
import type { Database } from "./types";

export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookieOptions: { domain: cookieDomain(process.env.NEXT_PUBLIC_ROOT_DOMAIN?.toLowerCase(), typeof location === "undefined" ? null : location.host) } },
  );
}
