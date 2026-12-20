import "server-only";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/types";
import type { DoorName } from "./types";

// Kiosk devices, QR check-in and the door (ADR 0023). Device and scan functions are service-role only and
// return { ok: false, error } instead of throwing, so the app calls them with the admin client after it has
// authenticated the person. Teacher and person functions run as the signed-in user and Postgres checks the role.

export type KioskError =
  | "bad_code" | "bad_pin" | "no_pin" | "locked" | "rate_limited" | "ticket_expired" | "ticket_used" | "no_shift"
  | "wrong_room" | "already_out" | "shift_full" | "overlap" | "grade_not_allowed" | "not_allowed" | "device_in_use"
  | "bad_pass" | "bad_name" | "bad_items" | "bad_leave_time" | "no_leave_time" | "no_term";
export type Failure = { ok: false; error: KioskError; locked_until?: string };
export type Outcome<T> = ({ ok: true } & T) | Failure;

export type PairedKiosk = { token: string; device_id: string; room: { id: string; name: string }; name: string };
export type Unlock = { nonce: string; unlocked_until: string };
export type NameHit = { person_id: string; display_name: string; grade: number | null; checked_in: boolean };
// What a check-in did. The core also returns the shift, person and hours; they ride along untyped.
export type ScanResult = { status: "in" | "out" | "chained" | "just_in" | "already_out"; reasons?: string[]; [key: string]: unknown };
export type Ticket = { ticket_id: string; method?: string; [key: string]: unknown };
export type DoorItem = { id: string; shift_id: string; token: string; scanned_at: string };
export type KioskPoll = { status: "unknown" | "revoked" | "ok" | "idle" | string; no_term?: boolean; [key: string]: unknown };

type Fn = keyof Database["public"]["Functions"];
type Args<F extends Fn> = Database["public"]["Functions"][F]["Args"];

const admin = () => createAdminClient();

// The caller's address for the rate limits: the first hop of x-forwarded-for (Vercel sets it), else x-real-ip.
// Routes always pass this to pairKiosk and scanTicket; the SQL puts a missing address in one shared bucket.
export const clientIp = (h: { get(name: string): string | null }): string =>
  (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip")?.trim() || "0.0.0.0";

type Rpc = { rpc: (fn: string, args: unknown) => PromiseLike<{ data: unknown; error: { message: string } | null }> };

// One cast in one place: Args<F> keeps every call site honest, the generated rpc typing cannot express "any function by name".
async function call<F extends Fn, T>(client: unknown, fn: F, args: Args<F>): Promise<T> {
  const { data, error } = await (client as Rpc).rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}
const service = <F extends Fn, T>(fn: F, args: Args<F>) => call<F, T>(admin(), fn, args);
const asUser = async <F extends Fn, T>(fn: F, args: Args<F>) => call<F, T>(await createClient(), fn, args);

// ---- the device (service role) ----
export const pairKiosk = (code: string, ip: string) => service<"pair_kiosk", Outcome<PairedKiosk>>("pair_kiosk", { p_code: code, p_ip: ip });
export const pollKiosk = (token: string, since?: string, ip?: string) => service<"kiosk_poll", KioskPoll>("kiosk_poll", { p_token: token, p_since: since, p_ip: ip });
export const unlockKiosk = (token: string, pin: string) => service<"kiosk_unlock", Outcome<Unlock>>("kiosk_unlock", { p_token: token, p_pin: pin });
export const typeName = (token: string, nonce: string, query: string) => service<"kiosk_type_name", Outcome<{ results: NameHit[] }>>("kiosk_type_name", { p_token: token, p_nonce: nonce, p_query: query });
export const checkInByName = (token: string, nonce: string, personId: string) => service<"kiosk_check_in_name", Outcome<ScanResult>>("kiosk_check_in_name", { p_token: token, p_nonce: nonce, p_person_id: personId });
export const setKioskRoom = (token: string, nonce: string, roomId: string) => service<"kiosk_set_room", Outcome<Record<string, unknown>>>("kiosk_set_room", { p_token: token, p_nonce: nonce, p_room_id: roomId });
export const unpairKiosk = (token: string, nonce: string) => service<"kiosk_unpair", Outcome<Record<string, unknown>>>("kiosk_unpair", { p_token: token, p_nonce: nonce });

// ---- the phone (service role) ----
// scanTicket runs before sign-in and records when the phone scanned; redeemTicket runs after, as the person.
export const scanTicket = (code: string, o: { ip: string; ua?: string; deviceCookie?: string }) =>
  service<"scan_ticket", Outcome<Ticket>>("scan_ticket", { p_code: code, p_ip: o.ip, p_ua: o.ua, p_device_cookie: o.deviceCookie });
export const redeemTicket = (authUid: string, ticketId: string, o: { deviceCookie?: string; forceOut?: boolean } = {}) =>
  service<"scan", Outcome<ScanResult>>("scan", { p_auth_uid: authUid, p_ticket_id: ticketId, p_device_cookie: o.deviceCookie, p_force_out: o.forceOut });

// ---- the signed-in person and teacher ----
export const createKioskPairing = (roomId: string, name: string) => asUser<"create_kiosk_pairing", { code: string; expires_at: string; room_id: string; name: string }>("create_kiosk_pairing", { p_room_id: roomId, p_name: name });
export const revokeKiosk = (deviceId: string) => asUser<"revoke_kiosk", Database["public"]["Tables"]["kiosk_devices"]["Row"]>("revoke_kiosk", { p_device_id: deviceId });
export const restoreKiosk = (deviceId: string) => asUser<"restore_kiosk", Database["public"]["Tables"]["kiosk_devices"]["Row"]>("restore_kiosk", { p_device_id: deviceId });
export const setKioskPin = (pin: string) => asUser<"set_kiosk_pin", boolean>("set_kiosk_pin", { p_pin: pin });
// change_kiosk_pin is newer than the generated types, so it is reached through the same loose client as the rest.
export const changeKioskPin = async (oldPin: string, newPin: string) => {
  const { error } = await ((await createClient()) as unknown as Rpc).rpc("change_kiosk_pin", { p_old: oldPin, p_new: newPin });
  if (error) throw new Error(error.message);
};
export const kioskPinIsSet = () => asUser<"kiosk_pin_is_set", boolean>("kiosk_pin_is_set", {});
export const roomPoster = (roomId: string) => asUser<"room_poster", string>("room_poster", { p_room_id: roomId });
export const myPassSeed = () => asUser<"my_pass_seed", string>("my_pass_seed", {});
export const doorScan = (shiftId: string, passToken: string, o: { scannedAt?: string; itemId?: string } = {}) =>
  asUser<"door_scan", Outcome<ScanResult>>("door_scan", { p_shift_id: shiftId, p_pass_token: passToken, p_scanned_at: o.scannedAt, p_item_id: o.itemId });
export const doorSync = (items: DoorItem[]) =>
  asUser<"door_sync", (Outcome<ScanResult> & { id: string })[]>("door_sync", { p_items: items });
export const answerLeaveTime = (sessionId: string, at: string) => asUser<"answer_leave_time", Database["public"]["Tables"]["sessions"]["Row"]>("answer_leave_time", { p_session_id: sessionId, p_at: at });
export const acceptLeaveTime = (sessionId: string) => asUser<"accept_leave_time", number>("accept_leave_time", { p_session_id: sessionId });

// ---- the teacher running the kiosk screen ----
// The typed-name fallback, behind the school's kiosk PIN. An empty query only checks the PIN. Door refusals
// (outside_window, already_checked_in, not_signed_up, ...) come back as { ok: false, error }; a caller without
// the door capability or on a shift that is not today still throws.
export const doorTypeName = (shiftId: string, pin: string, query: string) =>
  asUser<"door_type_name", { ok: true; results: DoorName[] } | { ok: false; error: string }>("door_type_name", { p_shift_id: shiftId, p_pin: pin, p_query: query });
export const doorCheckInName = (shiftId: string, pin: string, personId: string) =>
  asUser<"door_check_in_name", { ok: true } | { ok: false; error: string }>("door_check_in_name", { p_shift_id: shiftId, p_pin: pin, p_person_id: personId });
