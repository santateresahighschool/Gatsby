import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { claimAndRoute } from "@/features/auth/claim";
import { safeNext } from "@/features/auth/email";
import { fallbackUrl, googleOutcome } from "@/features/auth/google-error";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { origin, searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const jar = await cookies();
  const next = jar.get("gatsby-next")?.value;
  jar.delete({ name: "gatsby-next", path: "/auth" });
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(safeNext(next, await claimAndRoute()), origin));
  }
  // Google's refusal (a school policy, a cancel, anything else) goes back to the email step, never a dead end.
  const outcome = code
    ? "failed"
    : googleOutcome({
        error: searchParams.get("error"),
        error_code: searchParams.get("error_code"),
        error_description: searchParams.get("error_description"),
      });
  return NextResponse.redirect(new URL(fallbackUrl(outcome, "", next), origin));
}
