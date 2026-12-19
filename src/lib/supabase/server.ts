import { createServerClient } from "@supabase/ssr";
import { cookies, headers } from "next/headers";
import { cookieDomain } from "@/lib/school-address";
import type { Database } from "./types";

export async function createClient() {
  const cookieStore = await cookies();
  const h = await headers();
  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      // One session for every school subdomain (ADR 0055).
      cookieOptions: { domain: cookieDomain(process.env.NEXT_PUBLIC_ROOT_DOMAIN?.toLowerCase(), h.get("x-forwarded-host") ?? h.get("host")) },
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll(items) {
          try {
            items.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
          } catch {
            // Called from a Server Component, where cookies are read-only; a proxy refreshes the session instead.
          }
        },
      },
    },
  );
}
