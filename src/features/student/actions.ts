"use server";

// Student writes on Shifts. Each one reaches the database or says why it did not.
// TODO(console-nav 1.1): move onto the shared save kit when it lands.
import { revalidatePath } from "next/cache";
import { getMyFlags } from "@/db/settings";
import { isFeatureOn } from "@/features/settings/registry";
import { createClient } from "@/lib/supabase/server";
import { reasonOf, type Reason } from "./errors";

export type SignUpResult =
  | { ok: true; signupId: string; slot: "confirmed" | "waitlist"; place?: number; tookLast: boolean }
  | { ok: false; reason: Reason };
export type DropResult = { ok: true } | { ok: false; reason: Reason };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function done() {
  revalidatePath("/shifts");
  revalidatePath("/hours");
}

// The request id makes a double tap or a retry land once. A request id already used by a signup the
// student later dropped returns that cancelled row, so that case signs up again with a fresh id.
export async function signUp(shiftId: string, requestId: string, want: "confirmed" | "waitlist"): Promise<SignUpResult> {
  if (!UUID.test(shiftId) || !UUID.test(requestId)) return { ok: false, reason: "shift_not_found" };
  try {
    const supabase = await createClient();
    let r = await supabase.rpc("sign_up", { p_shift_id: shiftId, p_request_id: requestId });
    if (!r.error && r.data && r.data.state !== "active") r = await supabase.rpc("sign_up", { p_shift_id: shiftId, p_request_id: crypto.randomUUID() });
    if (r.error || !r.data) return { ok: false, reason: reasonOf(r.error?.message) };
    const row = r.data;
    const slot = row.slot as "confirmed" | "waitlist";
    if (slot === "waitlist") {
      const flags = await getMyFlags();
      if (!isFeatureOn(flags["feature.waitlist"])) {
        await supabase.rpc("cancel_signup", { p_signup_id: row.id });
        done();
        return { ok: false, reason: "shift_full" };
      }
    }
    const places = slot === "waitlist" ? await supabase.rpc("my_waitlist_positions") : null;
    const place = places?.data?.find((p) => p.signup_id === row.id)?.place;
    done();
    return { ok: true, signupId: row.id, slot, place, tookLast: want === "confirmed" && slot === "waitlist" };
  } catch {
    return { ok: false, reason: "error" };
  }
}

export async function drop(signupId: string): Promise<DropResult> {
  if (!UUID.test(signupId)) return { ok: false, reason: "signup_not_found" };
  try {
    const supabase = await createClient();
    const { error } = await supabase.rpc("cancel_signup", { p_signup_id: signupId });
    if (error) return { ok: false, reason: reasonOf(error.message) };
    done();
    return { ok: true };
  } catch {
    return { ok: false, reason: "error" };
  }
}
