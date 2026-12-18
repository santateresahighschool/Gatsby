import { NextResponse, type NextRequest } from "next/server";
import { claimAndRoute } from "@/features/auth/claim";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(await claimAndRoute(), origin));
  }
  return NextResponse.redirect(new URL("/not-on-roster?why=error", origin));
}
