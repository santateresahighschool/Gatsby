"use server";

// Student writes on Shifts. Each one reaches the database or says why it did not.
// TODO(console-nav 1.1): move onto the shared save kit when it lands.
import { revalidatePath } from "next/cache";
import { getMyFlags } from "@/db/settings";
import { disputeSignup, requestHours, setMyGrade, type Sent } from "@/db/student";
import { isFeatureOn } from "@/features/settings/registry";
import { untypedRpc } from "@/features/auth/untyped-rpc";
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

// One-tap Switch on a clash: drop the clashing signup and take the new shift in one database step, so a full or closed shift leaves the old one in place.
// Undo is the same call the other way round; `back` lets it land on the waitlist place that was dropped.
export async function switchSignup(dropId: string, shiftId: string, requestId: string, back = false): Promise<SignUpResult> {
  if (!UUID.test(dropId) || !UUID.test(shiftId) || !UUID.test(requestId)) return { ok: false, reason: "shift_not_found" };
  try {
    const supabase = await createClient();
    const r = await untypedRpc<{ id: string; slot: "confirmed" | "waitlist" }>(supabase as never, "switch_signup", { p_drop_signup_id: dropId, p_shift_id: shiftId, p_request_id: requestId, p_allow_waitlist: back });
    if (r.error || !r.data) return { ok: false, reason: reasonOf((r.error as { message?: string } | null)?.message) };
    done();
    return { ok: true, signupId: r.data.id, slot: r.data.slot, tookLast: false };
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

export type HoursResult = { ok: true; id: string; createdAt: string } | { ok: false; reason: Reason };

async function sent(run: () => Promise<Sent>): Promise<HoursResult> {
  try {
    if (!isFeatureOn((await getMyFlags())["feature.hour_requests"])) return { ok: false, reason: "requests_off" };
    const r = await run();
    if (!r.ok) return { ok: false, reason: reasonOf(r.message) };
    revalidatePath("/hours");
    return { ok: true, id: r.id, createdAt: r.createdAt };
  } catch {
    return { ok: false, reason: "error" };
  }
}

// Hours earned outside a shift. A teacher decides; the student sees it as waiting. The request id makes a resend after a lost answer land once.
export async function askForHours(what: string, hours: number, requestId: string): Promise<HoursResult> {
  if (typeof what !== "string" || typeof hours !== "number" || typeof requestId !== "string" || !UUID.test(requestId)) return { ok: false, reason: "error" };
  const text = what.trim().slice(0, 120);
  if (!text || !(hours > 0 && hours <= 24)) return { ok: false, reason: "error" };
  return sent(() => requestHours(text, hours, requestId));
}

// "This is wrong" on a shift row: the teacher gets the hours the shift should have earned plus the student's note.
export async function reportWrong(signupId: string, note: string): Promise<HoursResult> {
  if (typeof signupId !== "string" || typeof note !== "string" || !UUID.test(signupId)) return { ok: false, reason: "signup_not_found" };
  if (!note.trim()) return { ok: false, reason: "error" };
  return sent(() => disputeSignup(signupId, note.trim().slice(0, 200)));
}

// Hide or show my row on the Leaderboard. Hidden, other students read "Someone" and I keep my place in the ranks.
export async function setBoardHidden(hidden: boolean): Promise<{ ok: boolean }> {
  if (typeof hidden !== "boolean") return { ok: false };
  try {
    const { error } = await untypedRpc<boolean>((await createClient()) as never, "set_my_board_hidden", { p_hidden: hidden });
    if (error) return { ok: false };
    revalidatePath("/leaderboard");
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

// A student fixes the grade they joined with. It changes only their own row, and shift lists and grade limits follow on the next read.
export async function changeMyGrade(grade: number): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!Number.isInteger(grade) || grade < 9 || grade > 12) return { ok: false, error: "Pick your grade, 9 to 12." };
  try {
    const r = await setMyGrade(grade);
    if (!r.ok) return { ok: false, error: "That did not save. Try again." };
    done();
    return { ok: true };
  } catch {
    return { ok: false, error: "That did not save. Try again." };
  }
}
