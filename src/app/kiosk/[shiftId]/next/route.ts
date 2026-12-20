import { NextResponse } from "next/server";
import { getTimezone, getUpcomingShifts } from "@/db";
import { getPerson } from "@/features/auth/session";
import { pickKiosk } from "@/features/kiosk/pick";
import { nowIn } from "@/lib/time";

// A kiosk screen that has just run out of shift asks here whether another QR shift is in progress right now (back to
// back in the same room), and goes to it on its own. It only ever answers with a shift in progress, never a list.
export async function GET() {
  const person = await getPerson();
  if (!person?.is_admin) return NextResponse.json({ error: "signed_out" }, { status: 401 });
  try {
    const [shifts, tz] = await Promise.all([getUpcomingShifts(), getTimezone()]);
    const pick = pickKiosk(shifts, nowIn(tz));
    return NextResponse.json({ next: "open" in pick ? pick.open : null }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error("kiosk next failed", e);
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
