import "server-only";
import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { redeemTicket } from "@/db/kiosk";

// The kiosk QR is <origin>/c/<code>. scan_ticket records the scan before sign-in (ADR 0023), the ticket id waits in
// a cookie while the student signs in, and /check-in/ticket redeems it as them and lands on /check-in.
export const TICKET = "gatsby-ticket";
const DEVICE = "gatsby-device";

export async function deviceCookie() {
  const jar = await cookies();
  const found = jar.get(DEVICE)?.value;
  if (found) return found;
  const id = randomUUID();
  jar.set(DEVICE, id, { path: "/", maxAge: 60 * 60 * 24 * 400, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
  return id;
}

export async function redeemTo(authUid: string, ticketId: string, device: string) {
  const res = await redeemTicket(authUid, ticketId, { deviceCookie: device });
  return `/check-in?r=${res.ok ? res.action : `error:${res.error}`}`;
}
