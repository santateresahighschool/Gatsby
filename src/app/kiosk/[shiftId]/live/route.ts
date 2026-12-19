import { NextResponse } from "next/server";
import { getPerson } from "@/features/auth/session";
import { kioskLive } from "@/features/kiosk/state";

// The kiosk's poll. A plain GET, not a server action, so a stalled request after a phone sleeps can be aborted
// and never queues the next one behind it, and a deploy never strands the screen on a stale action id (ADR 0057).
export async function GET(_: Request, { params }: { params: Promise<{ shiftId: string }> }) {
  const person = await getPerson();
  if (!person?.is_admin) return NextResponse.json({ error: "signed_out" }, { status: 401 });
  const { shiftId } = await params;
  try {
    return NextResponse.json(await kioskLive(shiftId), { headers: { "cache-control": "no-store" } });
  } catch (e) {
    const code = e instanceof Error && e.message === "shift_not_found" ? 404 : 500;
    if (code === 500) console.error("kiosk live failed", e);
    return NextResponse.json({ error: code === 404 ? "shift_not_found" : "failed" }, { status: code });
  }
}
