import { pingDb } from "@/db/health";

export const dynamic = "force-dynamic";

// For uptime checks (ADR 0062). Open to anyone, so it says only ok or down and never why.
export async function GET() {
  const ok = await pingDb();
  return Response.json({ ok }, { status: ok ? 200 : 503, headers: { "cache-control": "no-store" } });
}
