import { headers } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { clientIp, scanTicket } from "@/db/kiosk";
import { TICKET, deviceCookie, redeemTo } from "@/features/kiosk/ticket";
import { createClient } from "@/lib/supabase/server";

// A phone that scanned the kiosk QR. Open to signed-out visitors (proxy.ts) so the scan time is kept before sign-in.
export async function GET(request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const [{ code }, h] = await Promise.all([params, headers()]);
  const device = await deviceCookie();
  const to = (path: string) => NextResponse.redirect(new URL(path, request.url));
  // The scan and the session check don't depend on each other, so they share one round trip.
  const [ticket, { data }] = await Promise.all([
    scanTicket(code, { ip: clientIp(h), ua: h.get("user-agent") ?? undefined, deviceCookie: device }),
    createClient().then((c) => c.auth.getClaims()),
  ]);
  // Signed out, /check-in would only be a bare sign-in page, so the reason rides along as a notice.
  if (!ticket.ok) return to(data?.claims ? `/check-in?r=error:${ticket.error}` : `/sign-in?notice=${ticket.error === "bad_code" ? "bad_code" : "scan"}`);
  if (data?.claims) return to(await redeemTo(data.claims.sub, ticket.ticket_id, device));
  // Set on the redirect itself so the ticket rides this exact response (cookies() writes merge in too, but this says so).
  const res = to(`/sign-in?next=${encodeURIComponent("/check-in/ticket")}`);
  res.cookies.set(TICKET, ticket.ticket_id, { path: "/", maxAge: 600, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
  return res;
}
