import "server-only";
import { getSignups } from "@/db";

export type KioskCounts = { here: number; out: number; pending: { id: string; name: string }[] };

// The live numbers under the code, read from the signups so the screen only ever shows real check-ins.
export async function kioskCounts(shiftId: string): Promise<KioskCounts> {
  const confirmed = (await getSignups(shiftId)).filter((r) => r.slot === "confirmed");
  return {
    here: confirmed.filter((r) => r.attendance === "here").length,
    out: confirmed.filter((r) => ["review", "present"].includes(r.attendance)).length,
    pending: confirmed.filter((r) => r.attendance === "signed_up").map((r) => ({ id: r.student.id, name: r.student.name })),
  };
}
