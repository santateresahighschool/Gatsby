# 0029 Calendar: picked dates, series edits and schedule undo

Status: accepted, 2026-12-18. Owner decisions (Josh) on texting and calendar colour. Builds on ADR 0026 for nights, roles and batches, and on ADR 0020 for the texts this sends.

## Decision

Picked dates are a set, not a rule. `create_on_dates` takes the exact dates a teacher clicked on the calendar and keeps every one of them, a no-school day included, because a date someone picked by hand is a choice and not a mistake; the result names which picked dates are no-school days and which are minimum days so the screen can say so after the fact. `copy_shifts_to_dates` puts the same role at the same local times on other picked dates, in the same event and series, and never copies signups.

Creations and copies reuse `batches` with kind `create_night`, so `undo_batch` still works on them and nothing new joins the kind check. Edits and deletes log in their own tables, `schedule_batches` and `schedule_edits`, one row per shift with the before and after it changed, and `batches.kind` stays exactly as ADR 0026 left it. `undo_schedule_batch` undoes either kind of batch for anyone who may plan the shifts in it. An undo that cannot revert an item, because the shift changed since or someone signed up, reports it and keeps that item open, so undoing a later batch first and then retrying this one works.

Undo checks permission before it touches anything, so someone who cannot plan every shift in a batch changes nothing, and a creation is marked undone only once every shift it made is gone, so a shift someone signed up for in the meantime leaves the batch open for its owner to finish later. Undo refuses to move the start of a shift someone has checked in to, the same rule an edit follows. A deleted shift's `account_code` is kept out of the logged snapshot that console users can read and sits in a column only the database functions see, so undo still puts back the identical row.

`shifts.updated_at` is the edit token. A trigger sets it with `clock_timestamp()` whenever a schedule column changes (times, capacity, location, role, audience, pay, grades, publish, close, QR, fixed hours, cancel and event), while signup counts and `series_id` leave it alone, so a student signing up never makes a teacher's drag stale. Each edit item may carry the token it was drawn from, and an item whose token no longer matches is refused on its own with `stale` while the rest of the batch applies. The token is passed around as the raw string Postgres returned, since a JavaScript date drops the microseconds the comparison needs.

A shift may have its own place. `shifts.location` is an override, the effective place is the override or else the event's location, and an empty override clears back to the event. Moving an event's location texts only the shifts that have no override of their own, because those are the only ones that actually moved.

Change texts wait a two minute settle before they send, and the outbox keeps one queued change text per person and shift, so several quick moves leave a single text with the final time. Josh decided the texts go out on their own after the hold, and the toast offers "Don't text" to pull them back. An undo while the text is still queued is silent and cancels it, and an undo after a text already went out sends one fresh text with the restored time, so nobody is left holding the wrong one.

A capacity raise can promote waitlisted students, and a promotion cannot be taken back without pulling someone out of a spot they were just told they have. So a promotion caused by a schedule edit follows that edit's texting choice, sending nothing when the teacher chose "Don't text" up front and otherwise settling for the same two minutes so "Don't text" on the toast still pulls it back, and a batch that promoted anyone offers no Undo: its result and the history carry `promoted`, the toast says how many were promoted, and `undo_schedule_batch` refuses it with `promoted` (decided in review of PR #40).

Calendar layers use six faint tints, and each tint is always paired with a word, so colour never carries meaning alone (Josh decided). The tokens land in `DESIGN.md` with the calendar screen work.

## Known gaps

Reminders still read `events.location` and so miss a shift's own override; that is a follow-up.

## Revisit if

Teachers ask for real repeat rules on the calendar again, or the two minute settle proves too slow for same-day changes.
