import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { claimAndRoute } from "@/features/auth/claim";
import { safeNext } from "@/features/auth/email";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const jar = await cookies();
      const next = jar.get("gatsby-next")?.value;
      jar.delete({ name: "gatsby-next", path: "/auth" });
      return NextResponse.redirect(new URL(safeNext(next, await claimAndRoute()), origin));
    }
  }
  return NextResponse.redirect(new URL("/not-on-roster?why=error", origin));
}
