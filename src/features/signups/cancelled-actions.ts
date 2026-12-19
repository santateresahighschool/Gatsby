"use server";

import { cancelledSignups, type CancelledSignup } from "@/db";
import { UUID } from "./words";

// Who cancelled their own signup on this shift, for the roster's greyed rows. A failed read just shows none.
export async function loadCancelled(shiftId: string): Promise<CancelledSignup[]> {
  if (!UUID.test(shiftId)) return [];
  try {
    return await cancelledSignups(shiftId);
  } catch {
    return [];
  }
}
