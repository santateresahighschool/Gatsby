import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { getMe } from "@/features/auth/session";
import { afterRedeem } from "@/features/student/check-in-result";
import { TICKET, deviceCookie, redeemTo } from "@/features/kiosk/ticket";
import { createClient } from "@/lib/supabase/server";

// Where sign-in lands after a scan made while signed out: redeem the waiting ticket as the person who just signed in.
export async function GET(request: NextRequest) {
  const jar = await cookies();
  const ticket = jar.get(TICKET)?.value;
  const { data } = await (await createClient()).auth.getClaims();
  const path = ticket && data?.claims ? await redeemTo(data.claims.sub, ticket, await deviceCookie()) : "/check-in?r=error:ticket_expired";
  // Not on the roster yet: go finish joining, with the ticket kept for a quick join. Anything else spends it.
  const { to, keepTicket } = afterRedeem(path, path.endsWith("not_allowed") ? (await getMe())?.person : undefined);
  if (!keepTicket) jar.delete(TICKET);
  return NextResponse.redirect(new URL(to, request.url));
}
