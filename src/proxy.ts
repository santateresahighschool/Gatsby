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
  // The home page and the legal pages are public: Google's brand review and every first-time visitor read them signed out.
  const open = pathname === "/" || pathname === "/privacy" || pathname === "/terms" || pathname === "/sw.js" || pathname.startsWith("/auth/") || pathname.startsWith("/api/");
  if (!data?.claims && !open) {
    // A page opened while signed out comes back to it after sign-in.
    const target = new URL("/", request.url);
    if (request.method === "GET" && pathname !== "/") target.searchParams.set("next", pathname + request.nextUrl.search);
    const redirect = NextResponse.redirect(target);
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  }
  // Remember the last surface a staffer used, so sign-in can send someone with console access back to it (ADR 0030).
  const surface = pathname.startsWith("/duties") ? "duties" : pathname.startsWith("/teacher") ? "console" : null;
  if (surface && data?.claims && request.cookies.get("gatsby_surface")?.value !== surface) {
    response.cookies.set("gatsby_surface", surface, { path: "/", httpOnly: true, sameSite: "lax", secure: true, maxAge: 60 * 60 * 24 * 365 });
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
