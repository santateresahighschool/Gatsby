import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/lib/supabase/types";

// Refreshes the Supabase session cookie on every page request and sends signed-out visitors to the sign-in screen.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(items) {
          items.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          items.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  const { data } = await supabase.auth.getClaims();
  const { pathname } = request.nextUrl;
  // API routes answer for themselves (401 or a cron secret), and the service worker must load without a session.
  // /c/<code> is the kiosk QR, open so a scan is recorded before sign-in (ADR 0023).
  // The home page, pricing, sign-in, join links (they name the school before sign-in), the articles, the sitemap and the legal pages are public: Google's brand review and every first-time visitor read them signed out.
  const open = pathname === "/" || pathname === "/sign-in" || pathname === "/pricing" || pathname === "/privacy" || pathname === "/terms" || pathname === "/guides" || pathname.startsWith("/guides/") || pathname === "/sitemap.xml" || pathname === "/robots.txt" || pathname.startsWith("/join/") || pathname === "/sw.js" || pathname.startsWith("/auth/") || pathname.startsWith("/c/") || pathname.startsWith("/api/") || (process.env.NODE_ENV !== "production" && pathname.startsWith("/dev/"));
  if (!data?.claims && !open) {
    // A page opened while signed out comes back to it after sign-in.
    const target = new URL("/sign-in", request.url);
    if (request.method === "GET" && pathname !== "/") target.searchParams.set("next", pathname + request.nextUrl.search);
    const redirect = NextResponse.redirect(target);
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
