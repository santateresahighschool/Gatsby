import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { TICKET, deviceCookie, redeemTo } from "@/features/kiosk/ticket";
import { createClient } from "@/lib/supabase/server";

// Where sign-in lands after a scan made while signed out: redeem the waiting ticket as the person who just signed in.
export async function GET(request: NextRequest) {
  const jar = await cookies();
  const ticket = jar.get(TICKET)?.value;
  jar.delete(TICKET);
  const { data } = await (await createClient()).auth.getClaims();
  const path = ticket && data?.claims ? await redeemTo(data.claims.sub, ticket, await deviceCookie()) : "/check-in?r=error:ticket_expired";
  return NextResponse.redirect(new URL(path, request.url));
}
