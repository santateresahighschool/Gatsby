# 0023 Kiosk devices, QR check-in and the door

Status: accepted, 2026-12-18. Owner decision (Josh), for Mr. Pham's launch on 2027-01-05. Builds on ADR 0015 for session and review rules and on ADR 0021 for who counts as staff.

## Decision

A room owns the kiosk. Rooms are rows (`rooms`, with aliases), a shift may name one through `room_id`, and a shift without one falls back to the room whose name or alias matches the event's free-text location. A kiosk is a paired device in one room and shows whatever shift is live there, with the next one when none is.

Pairing is a code, not a login. A teacher calls `create_kiosk_pairing(room, name)` and types the 6-digit code on the device; `pair_kiosk` burns it, rate-limits failures per IP and returns a long random token that only its sha256 is stored for. A teacher can `revoke_kiosk` and `restore_kiosk` a device, and the revoked device finds out on its next poll. The device list is a column-level select grant on `kiosk_devices` that leaves the secret and the token hash out.

The kiosk menu is behind a PIN. `kiosk_unlock(token, pin)` checks a bcrypt hash that lives in `kiosk_secrets`, not on `schools`, because every signed-in user can read `schools`. Five wrong PINs lock the device for 5 minutes. A right PIN returns a nonce valid for 5 minutes that `kiosk_type_name`, `kiosk_check_in_name`, `kiosk_set_room` and `kiosk_unpair` all require.

The screen shows a QR whose 6-digit code is an HMAC of the device secret over a 30-second window, and the server accepts the current and the previous window. A phone opens the URL and `scan_ticket` records a ticket (10 minute life, scanned time kept) before sign-in, so a student who must log in first is still checked in at the time they scanned. After sign-in `scan` redeems the ticket as the signed-in person. A replay by the same person returns the stored result, a ticket used by someone else is refused, and a ticket redeemed over 5 minutes after the scan is flagged `late_ticket`.

Two other codes reach the same door. A live shift's own code (the teacher laptop, `kiosk_code`) works in the shift's check-in window, and a room poster (`room_poster`, 5 characters, one per room and term) works any time the room has a shift. A poster scan from outside the school network, when the room asks for it and the school lists its CIDRs, is flagged `off_network` for review and never refused, because a school's Wi-Fi is not reliable enough to lock students out.

A student with no phone is checked in by typed name. After unlock the kiosk searches the live shift's confirmed signups (the school roster for a drop-in event), needs 3 characters, returns at most 5 people, and `kiosk_check_in_name` checks in with method `kiosk` and reason `typed_name`.

One core does every check-in. A scan inside the room's open session checks out, a second scan within 3 minutes returns `just_in` because phones fire a URL twice, and a scan of a second room while one is open checks out of the first at that moment and checks into the second as a `chained` session. The window opens `checkin_opens_minutes` before the shift and closes at its end. Staff scan the same way as students.

Each student carries a pass for a door scanner. `my_pass_seed` returns a per-person seed and the phone shows `g1.{person_id}.{w}.{mac}`, where mac is the first 8 bytes in hex of HMAC-SHA256 keyed by the seed over `{person_id}.{w}`. `door_scan` accepts windows w-2 to w+2 around the scan time and records the skew, is idempotent per item id, and `door_sync` replays an offline batch one final result per item.

A forgotten checkout no longer pays for the whole shift. `close_stale_sessions` closes a session once the shift ended plus the check-in grace has passed, with checkout set to check-in and credit 0, flagged for review. The person answers when they left with `answer_leave_time` (after check-in, at or before the end) and the teacher's `accept_leave_time` applies it and credits the hours through the one credit function, so one key gives the credit. A backfill migration sets old auto-closed sessions that were closed at shift end back to zero.

`sweep_kiosk` runs hourly by pg_cron and deletes tickets, attempts and pairings older than a day.

## Conventions

Service functions (`pair_kiosk`, `kiosk_poll`, `kiosk_unlock`, `kiosk_type_name`, `kiosk_check_in_name`, `kiosk_set_room`, `kiosk_unpair`, `scan_ticket`, `scan`) are callable only by `service_role` and return `{ok:false, error}` instead of raising, so counters and attempt logs persist; the app calls them through the admin client after it has authenticated the person. Teacher and person functions (`create_kiosk_pairing`, `revoke_kiosk`, `restore_kiosk`, `set_kiosk_pin`, `kiosk_pin_is_set`, `room_poster`, `my_pass_seed`, `door_scan`, `door_sync`, `answer_leave_time`, `accept_leave_time`) go to `authenticated` and check the role inside. Underscore helpers stay private.

Error codes: `bad_code`, `bad_pin`, `no_pin`, `locked`, `rate_limited`, `ticket_expired`, `ticket_used`, `no_shift`, `wrong_room`, `already_out`, `shift_full`, `overlap`, `grade_not_allowed`, `not_allowed`, `device_in_use`. Rate limits: 20 failed codes a minute per IP (120 when the IP is on the school network), 20 per device cookie, 600 hard cap per IP, 10 failed redeems per person per 10 minutes.

## Consequences

`dispute_signup` is untouched, so it can still prefill a full shift's hours for a session auto-closed at zero; fixing it is a follow-up. Time cannot be faked from the app, so tests back-date `sessions.checked_in_at`. Pg_cron and the new migrations are applied to the live database by the coordinator after merge.

The door follows ADR 0021: `_door_actor` and `_door_actor_late` ask `can('door')` and `can('door', event)`, never a role literal. Walking into a second room closes the person's other open sessions at the scan. `pair_kiosk` and `scan_ticket` put a missing address in one shared rate-limit bucket (`0.0.0.0`), and the routes always pass the first `x-forwarded-for` hop. `kiosk_unlock` locks the device row before it reads `pin_fails`. `20261229100000_kiosk_after_texts.sql` redefines `accept_leave_time` (dismisses the pending checkout proposal) and `decide_checkout_proposal` (never rewrites a session closed for real) so they sort after the texts migration on a fresh reset and live alike.
