# 0013 Baseline schema: what Postgres guarantees

Status: accepted, 2026-12-18

## Decision

The first migrations in `supabase/migrations/` create the whole backend the ADR 0011 screens read, on the Supabase project named `gatsby` in the STHS organization (free plan, US West). `supabase/seed.sql` fills it with invented data and is dated relative to the day it runs, with one shift live right now.

Tables: `schools` (domains, timezone, hours goal, bell schedule, no-school dates, check-in lead time), `people` (students and teachers; role comes from the roster and the school's domains), `events` (credit rule, drop-in flag, archived instead of deleted), `shifts` (capacity with maintained confirmed and waitlist counts, grade limit, publish time, signup close, series id), `shift_secrets`, `signups` (confirmed or waitlist, active or cancelled or removed, plus review status), `sessions` (one check-in to check-out span per signup), `hours_entries` (the ledger), `hours_requests` and the views and functions around them.

How the rules from ADR 0004 are enforced:

- Capacity: `sign_up` locks the shift row, and a named check `shifts_confirmed_within_capacity` is the backstop, so shrinking capacity below the confirmed count is refused.
- Waitlist: ordered by an identity column, and `refresh_shift` promotes the first in line (stamping `promoted_at` for the notification) whenever a spot opens or capacity grows.
- Overlap: a trigger refuses a second active signup that overlaps in time unless a teacher overrides with a recorded reason.
- Signups are idempotent on `(person, request_id)`, close a set number of minutes before start, and students cannot cancel after the start.
- A waitlisted student cannot attend (a check constraint and a trigger), and one signup can hold only one non-voided shift credit (a partial unique index).
- The ledger refuses deletes and edits; the only allowed change is voiding with a reason. Future-dated entries stay out of `person_hours`.
- Recurrence (`generate_shifts`) builds each shift from local wall-clock time in the school's timezone and skips no-school dates.

Check-in follows ADR 0005. `kiosk_code` returns an HMAC code that changes every 30 seconds, and a scan is accepted in its own window or the one before. The poster code is fixed per shift and only works from the check-in lead time before the start until the end. One device per student per shift is a unique index. A student who forgets to check out is closed at the shift end by `close_stale_sessions` (pg_cron, every five minutes) and stays pending for the teacher.

Review follows ADR 0011. Signup `review_status` is pending, present or absent, and `review_signup` credits hours by the event's credit rule, or voids them when a teacher un-marks. A teacher edits any student's hours with `adjust_hours`, which writes a ledger row with a reason.

Access: RLS lets a student read only their own rows and a teacher read their school; anon reads nothing. Writes that protect a count or a credit go through `security definer` functions that raise stable error codes (`overlap`, `shift_closed`, `shift_started`, `bad_code`, `outside_window`, `waitlisted_cannot_attend` and so on). Sign-in calls `claim_person()`, which links the Google account to a roster row, parks an unknown staff-domain email as a pending teacher, and refuses anything else.

The UI uses `src/lib/supabase/`: a browser client, a cookie-based server client and a server-only service-role client for the demo before real sign-in. Types in `types.ts` are generated from the live schema.

## Why

ADR 0004 says the database refuses anything wrong, so the app can stay simple and optimistic. Building the schema once, with the ADR 0011 screens in mind, lets every screen read real rows from day one.

## Later

Series editing, notifications for promoted students, Canvas push, a trigger on `auth.users` to claim people automatically, and a teacher tool for clearing a device.
