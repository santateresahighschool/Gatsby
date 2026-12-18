# 0026 Console for students and staff: roles, templates, series, stipends and cancelled shifts

Status: accepted, 2026-12-18. Owner decision (Josh), for Mr. Pham's launch on 2027-01-05. Builds on ADR 0021 for who counts as staff and what a scope may touch, on ADR 0020 for the texts this sends, and on ADR 0025 for keys.

## Decision

Audience belongs to the shift, never to a mode of the console. A shift is one role at one time ("Chain crew", 4 people, 7:00 to 9:45pm) and an event is the night or program that groups them. Each shift carries an audience (`students`, `staff` or `both`), a pay flag (`unpaid` or `paid`), an optional account code for payroll and its own fixed hours, so one game night holds a student scorekeeper and a paid staff gate under the same title. Students see and take only `students` and `both` shifts, and Postgres refuses the rest with `wrong_audience`, for a teacher placing someone as much as for a person signing themselves up. The check works before and after 0021 adds the `staff` role, so this can merge first.

Everything a night needs is created in one call. `create_night` makes the event and all its role shifts, optionally repeated on chosen weekdays until a date or the term end, and skips every `no_school_dates` entry. `series_preview` returns the same dates with `skipped` and `minimum_day` marked, so the console shows what will happen before it does. A single date is taken as typed, even a no-school day or a past night, because retro logging needs it.

Templates are rows, not code. `shift_templates` holds a name and roles whose times are minutes from the night's start, so changing the start moves every role together; eight are seeded for every school from the real Athletics, Afterschool Help and Dance bundles in the SignUpGenius export, and new schools receive them on insert. `save_template` stores any existing night with offsets measured from its earliest role. `duplicate_event` copies a night's roles to a new date and never its signups.

Stipends are hours entries of kind `stipend`, with pay and account code, granted through the same undoable batch as manual hours, so "Class Advisor 10 h" stops being a fake midnight shift. `bulk_add_hours` keeps its argument order and gains kind, pay, account code and an effective date.

A cancelled shift stays as a row with its reason. `cancel_shift` runs as a batch: with credit-present it credits only people who checked in and closes their session, removes everyone else and texts the confirmed ones, and `undo_batch` restores all of it. `sign_up` and `_add_signup` refuse a cancelled shift. Credit uses the shift's own fixed hours before the event's, and the entry copies the shift's pay and account code so a later edit never rewrites payroll history.

## One place for check constraints

This migration alone extends the `kind` checks: `batches.kind` gains `create_night`, `close_shift`, `retro`, `cancel_shift` and `claim_offer`; `outbound_messages.kind` gains `open_role`, `checkout_ack`, `offer_claimed` and `shift_cancelled`; `hours_entries.kind` gains `stipend` and `retro`. Each check is rebuilt from the definition in `pg_constraint`, so kinds added by other migrations survive. Later builders add UI and functions but never touch these constraints.

## Known gaps

`check_in` and `check_out` still require `role = 'student'`, so staff cannot check in until the kiosk and access work widens them. A migration that rewrites `outbound_messages.kind` with a fixed list after this one would drop the new kinds, so any such migration must extend instead.

## Revisit if

Templates need per-school editing beyond saving a night, or payroll needs pay periods with approval, which is the signal to give payroll its own ADR.
