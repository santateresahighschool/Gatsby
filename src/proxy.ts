import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { untypedRpc } from "@/features/auth/untyped-rpc";
import { daisyRedirect } from "@/lib/daisy-redirect";
import { cookieDomain, parseHost } from "@/lib/school-address";
import type { Database } from "@/lib/supabase/types";

// A school's address is looked up once a minute per server instance, never on every request (ADR 0055).
const slugs = new Map<string, { free: boolean; at: number }>();
const SLUG_TTL = 60_000;
// An unclaimed address is rechecked within seconds, so a school founded a moment after someone typed its name is not a 404.
const FREE_TTL = 5_000;

// True only when the database says no school has this slug. A failed lookup lets the request through; the page's own tenancy check still stops a wrong school.
async function isUnknownSlug(supabase: SupabaseClient<never>, slug: string) {
  const hit = slugs.get(slug);
  if (hit && Date.now() - hit.at < (hit.free ? FREE_TTL : SLUG_TTL)) return hit.free;
  const { data, error } = await untypedRpc<string>(supabase, "school_slug_status", { p_slug: slug });
  if (error) return false;
  if (slugs.size > 500) slugs.clear();
  slugs.set(slug, { free: data === "free", at: Date.now() });
  return data === "free";
}

// Before cookies spanned subdomains the session lived host-only on the apex. On the apex, move such a session to the shared
// domain and expire the old copy, so signed-in people are not signed out by the move and the two never fight.
function carryLegacy(request: NextRequest, response: NextResponse, domain: string | undefined, apex: boolean) {
  if (!domain || !apex) return;
  for (const c of request.cookies.getAll()) {
    if (!/^sb-.+-auth-token/.test(c.name) || !c.value || response.cookies.has(c.name)) continue;
    response.cookies.set(c.name, c.value, { domain, path: "/", maxAge: 400 * 24 * 3600, sameSite: "lax", secure: true });
    response.headers.append("set-cookie", `${c.name}=; Max-Age=0; Path=/`);
  }
}

// Reads which school's address this is, refreshes the Supabase session cookie on every page request and sends signed-out visitors to the sign-in screen.
export async function proxy(request: NextRequest) {
  const root = process.env.NEXT_PUBLIC_ROOT_DOMAIN?.toLowerCase() || null;
  const domain = cookieDomain(root, request.headers.get("host"));
  const host = parseHost(request.headers.get("host"), root);
  // These three come only from this function, so a visitor's own copies are dropped first.
  for (const name of ["x-gatsby-school", "x-gatsby-apex", "x-gatsby-path"]) request.headers.delete(name);
  request.headers.set("x-gatsby-path", request.nextUrl.pathname + request.nextUrl.search);
  if (host.kind === "apex") request.headers.set("x-gatsby-apex", "1");
  if (host.kind === "school") request.headers.set("x-gatsby-school", host.slug);

  // Old Daisy links on Santa Teresa's address go back to Daisy (ADR 0055), before any session or database work.
  if (host.kind === "school") {
    const daisy = daisyRedirect(host.slug, request.nextUrl.pathname, request.nextUrl.search);
    if (daisy) return NextResponse.redirect(daisy, 308);
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookieOptions: { domain },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(items) {
          items.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          items.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
          // A session written before cookies spanned subdomains is host-only on the apex; expire it so the two never fight.
          if (domain) items.forEach(({ name }) => response.headers.append("set-cookie", `${name}=; Max-Age=0; Path=/`));
        },
      },
    },
  );

  // An address that no school holds is a clean 404 before any auth work.
  if (host.kind === "unknown" || (host.kind === "school" && (await isUnknownSlug(supabase as never, host.slug)))) {
    return NextResponse.rewrite(new URL("/school-not-found", request.url), { status: 404 });
  }

  const { data } = await supabase.auth.getClaims();
  const { pathname } = request.nextUrl;
  // API routes answer for themselves (401 or a cron secret), and the service worker must load without a session.
  // /c/<code> is the kiosk QR, open so a scan is recorded before sign-in (ADR 0023).
  // The home page, pricing, sign-in, join links (they name the school before sign-in), the articles, the docs (ADR 0066), the sitemap and the legal pages are public: Google's brand review and every first-time visitor read them signed out.
  const open = pathname === "/" || pathname === "/sign-in" || pathname === "/pricing" || pathname === "/privacy" || pathname === "/terms" || pathname === "/student-data" || pathname.startsWith("/student-data/") || pathname === "/guides" || pathname.startsWith("/guides/") || pathname === "/docs" || pathname.startsWith("/docs/") || pathname === "/opengraph-image" || pathname === "/sitemap.xml" || pathname === "/robots.txt" || pathname.startsWith("/join/") || pathname === "/sw.js" || pathname.startsWith("/auth/") || pathname.startsWith("/c/") || pathname.startsWith("/api/") || (process.env.NODE_ENV !== "production" && pathname.startsWith("/dev/"));
  if (!data?.claims && !open) {
    // A page opened while signed out comes back to it after sign-in.
    const target = new URL("/sign-in", request.url);
    if (request.method === "GET" && pathname !== "/") target.searchParams.set("next", pathname + request.nextUrl.search);
    const redirect = NextResponse.redirect(target);
    // Whole Set-Cookie headers, because a cookie and its host-only delete share a name.
    carryLegacy(request, response, domain, host.kind === "apex");
    response.headers.getSetCookie().forEach((c) => redirect.headers.append("set-cookie", c));
    return redirect;
  }
  carryLegacy(request, response, domain, host.kind === "apex");
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
