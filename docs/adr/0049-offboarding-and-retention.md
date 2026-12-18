# 0049 Offboarding, retention windows and opt-in phone numbers

Status: accepted, 2026-12-18.

## Decision

A person or a whole school can be removed completely, and short-lived operational data ages out on a schedule, so the product keeps only what a school still needs. The minors rule of northstar stands: name, email and grade, plus an opt-in phone number for reminders.

Offboarding is two service-role RPCs, `delete_person(p_id, p_dry_run)` and `offboard_school(p_id, p_dry_run)`, in migration `20270106100000_offboarding_retention.sql`. Both refuse any caller that is not the service role (a signed-in user or anon cannot even execute them), and both take a dry run that does the whole delete inside a subtransaction, returns the exact row counts per table as `{dry_run, counts}` and rolls everything back. Everything that is about the person goes: their signups, hours entries, phone number, codes, push subscriptions, passes, Canvas links, sessions, texts, scan attempts and proposals, the access log rows that name them as the target, their login in auth, and their email in any import plan. Rows they only acted in survive with the actor emptied: events they made, batches they ran, grants they gave, ledger rows they created. To allow that, the nine actor columns that were `not null` (`access_grants.granted_by`, `batches.created_by`, `canvas_overrides.set_by`, `canvas_push_batches.created_by`, `door_scans.actor_id`, `officer_actions.actor_id`, `paper_scans.scanned_by`, `schedule_batches.actor`, `schedule_edits.actor`) become nullable, and the two checks that tied an actor to its timestamp (`batches_void_complete`, `shifts_closed_has_actor`) now only require a timestamp whenever an actor is set. Deleting a student frees their seat, so the waitlist promotes as it does for any drop. A test walks every foreign key to `people` and fails when a new one is not handled, so the next table cannot forget it.

The access log stays append-only. `UPDATE` is always refused. `DELETE` is refused unless the transaction setting `gatsby.offboarding` is on, which only the two RPCs set and which they reset before returning. The hours ledger gets the same door: `gatsby.ledger_delete = 'offboard'` lets the RPCs delete ledger rows and lets an update change only `created_by` and `voided_by`.

Retention is `sweep_retention()`, scheduled daily by the cron job `sweep-retention` and callable only by the service role. Windows: outbound messages 180 days and only terminal ones (sent, failed, canceled), never queued ones; door scans 90 days; checkout proposals 90 days; staff alerts 180 days; settings history 1 year; paper scans 1 year; `kiosk_devices.last_ip` and `push_subscriptions.user_agent` emptied after 30 days.

Import plans keep the roster only as long as needed. A trigger and a one-time backfill strip the phone from every person in the plan once the run is applied, and also `canvas_user_id` once the run is locked.

## Phone numbers

Josh's decision: a student's phone number is kept only as an explicit opt-in with a recorded consent timestamp, and it is deleted when texts are turned off (in the app or by replying STOP) and when the person is offboarded. Phone numbers never appear in retention dumps. STOP leaves behind only a SHA-256 fingerprint of the number in `sms_stops` (a fixed prefix, not a secret: anyone who could read the table could test guessed numbers, which is why only the server can read it), readable by the server only, so a number that said STOP cannot be put back in by `set_sms_opt_in` until the person replies START; `set_sms_opt_in` raises `number_stopped` for it. The server already refuses to queue or claim a text without the opt-in timestamp (`_enqueue_sms`, `claim_messages`). No phone-entry screen exists in `src` yet, so no checkbox was added; whoever builds it must call `set_sms_opt_in` and show the consent text.

## Consequences

- Removing a school or a student is one call with a preview, and the preview is exact.
- Opting out used to keep the number with an opt-out flag; it now removes the number, so tests that read the old flag read the stop hash instead.
- A new table that references `people` or carries `school_id` must be added to the two RPCs, or the audit test fails.
- The error copy for `number_stopped` is not written because `src/lib/errors.ts` does not exist yet.

- Numbers stored before this rule were purged by the migration: every opted-out row and every student number without an opt-in. A staff number loaded from a school roster stays until the staff member removes it, and is never texted without an opt-in. A trigger on `outbound_messages` cancels any text to a number whose fingerprint is in `sms_stops`.
- `delete_person` also removes the `door_scans` rows that name the student in their result, and deletes a login reached only through `memberships`. `access_log.actor_id` may keep the deleted person's id, an inert uuid, because the log is append-only. `kiosk_devices.last_ip` ages out 30 days after the device last polled, not after it was set.
