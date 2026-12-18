import "server-only";
import { getSignups } from "@/db";

export type KioskCounts = { here: number; out: number; recent: string[] };

// "First L.", the most a screen anyone can walk up to ever shows of a name.
const short = (name: string) => {
  const parts = name.trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.` : parts[0];
};

// The live numbers under the code, read from the signups so the screen only ever shows real check-ins. The roster
// never reaches the screen: only the counts and the last three arrivals, by short name.
export async function kioskCounts(shiftId: string): Promise<KioskCounts> {
  const confirmed = (await getSignups(shiftId)).filter((r) => r.slot === "confirmed");
  const here = confirmed.filter((r) => r.attendance === "here");
  return {
    here: here.length,
    out: confirmed.filter((r) => ["review", "present"].includes(r.attendance)).length,
    recent: here
      .sort((a, b) => (b.checkedIn ?? "").localeCompare(a.checkedIn ?? ""))
      .slice(0, 3)
      .map((r) => short(r.student.name)),
  };
}
