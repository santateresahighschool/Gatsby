# 0015 Pilot rules: terms, partial Canvas credit, honest review, batches, door, cascades, texts and the kiosk contract

Status: accepted, 2026-12-18

## Decision

The pilot rules below are enforced in Postgres (ADR 0004) by migrations `20261218110000` to `20261218110800`, on top of the baseline in ADR 0013. The UI calls the functions and views listed at the end and never reimplements a rule.

Terms:

- A school has non-overlapping terms, Fall and Spring, in `terms`. `term_for(school, at)` returns the term a moment belongs to, and `current_term_id()` is that term for the signed-in school.
- Every ledger row carries `hours_entries.term_id`, set from the shift start (or the effective date for manual rows). `person_hours` counts the current term only, and `person_term_hours` gives each term.
- The goal is 25 hours per term (`schools.hours_goal`). Hours never carry over between terms.

Partial credit for Canvas:

- A student's score is `canvas_points`, which is `min(20, hours / 25 * 20)` for the assignment's term only, so there is no carry-over.
- `canvas_assignments` plans one assignment per school and term, `canvas_links` maps a student to a Canvas user, and `canvas_pushes` holds one row per student per assignment.
- Gatsby writes to Canvas only through assignments it created itself (ADR 0012). There are no Canvas API calls in the database: a service-role worker claims pushes with `claim_canvas_pushes` and reports back with `finish_canvas_push`.
- A push carries the absolute score, never an increment, so a replay or a retry leaves the same grade.

Honest review:

- A check-in by poster code, an auto-closed session and a walk-in set `sessions.attention_reasons`, and `needs_attention` is true until a teacher reviews or edits it.
- `bulk_review` skips flagged sessions when marking present unless `p_include_flagged` is true, and reports each skip with its reason.

Batches with undo:

- Bulk actions (review, add hours, add to shift, remove) run as a batch whose id the client makes. Sending the same batch id again returns the stored result and changes nothing.
- Each item succeeds or is skipped on its own, so one bad row never fails the batch. `undo_batch` reverses what the batch did, requires a reason and can run once.

Officer door role:

- A teacher can mark a student as an officer with `set_officer`. An officer can work the door only for today's shifts in school time (`shift_not_today` otherwise).
- Every door action (check in, walk-in, give a spot) is written to `officer_actions`, and a teacher reviews them with `review_officer_actions`. A teacher's own door actions are reviewed already.

Cascades:

- Removing a signup needs a reason, stored on the signup, and voids any hours it earned.
- Waitlist promotion stops 2 hours before the start (`schools.promotion_cutoff_minutes`), and a full shift with a waiting line sends new signups to the waitlist.
- A disabled account leaves its upcoming shifts and its queued texts and Canvas pushes are canceled. The ledger is untouched.
- Moving a shift flags students who now clash with another signup. `signup_clashes` lists the pairs and `resolve_clash` records a teacher's reason. A moved shift or place also queues a `shift_changed` text.

Texts (provider Telnyx, ADR 0014):

- Three fixed templates, reminder, promoted and shift_changed, plus one short teacher message to a shift, `message_shift`: at most 160 characters and a restricted character set so it stays one segment.
- Students opt in themselves on the Hours tab with `set_sms_opt_in`, leave with `sms_opt_out`, and STOP by text goes through `sms_inbound`.
- Sending happens only between 8 a.m. and 9 p.m. in school time. `claim_messages` and `finish_message` are service-role only, as is `confirm_sms_phone`.
- Phone numbers are private. They live in `person_sms`, readable only by that person and the service role. Teachers see only an opted-in boolean from `sms_status()`.

Leaderboard: `leaderboard()` answers only for a signed-in, active person who is verified on the roster, and returns full names inside the roster only (ADR 0014).

Kiosk code contract:

- The client calls `kiosk_code(p_shift_id)`, shows `code`, counts down from `seconds_left`, refetches at zero and never derives a code.
- `shift_secrets` is not readable by any client. Teachers get the fixed poster code from `poster_code(p_shift_id)`.

## What the UI calls

- M1 terms: `terms`, `term_for`, `current_term_id`, `person_hours`, `person_term_hours`
- M2 batches: `bulk_review`, `bulk_add_hours`, `bulk_add_to_shift`, `bulk_remove`, `undo_batch`, `batches`, `batch_items`
- M3 honest review: `sessions.needs_attention`, `sessions.attention_reasons`, `bulk_review` (`p_include_flagged`), `review_signup`, `teacher_set_session`
- M4 outcomes and dispute: `my_shift_outcomes`, `dispute_signup`, `review_hours_request`
- M5 door and officer: `is_officer`, `set_officer`, `door_roster`, `door_search`, `door_check_in`, `door_add_walk_in`, `door_give_spot`, `review_officer_actions`, `officer_actions`
- M6 texts: `set_sms_opt_in`, `sms_opt_out`, `sms_status`, `message_shift`, `outbound_messages`, `person_sms` (own row)
- M7 leaderboard: `leaderboard`
- M8 canvas: `plan_canvas_assignment`, `canvas_assignments`, `canvas_links`, `canvas_pushes`, `canvas_points`
- M9 cascades: `remove_signup`, `promote_signup`, `signup_clashes`, `resolve_clash`
- M10 kiosk: `kiosk_code`, `poster_code`

## Why

The owner decided these rules on 2026-12-18 for the pilot, after walking the flows the teacher and officers will run every week. Putting them in Postgres keeps the app simple and optimistic, the same reason as ADR 0004, and keeps students' phone numbers out of anything a teacher can read.

## Later

The Canvas worker, the Telnyx sender and the texted confirmation code run outside the database and are built next. Their Telnyx account and sender registration are still the open items in ADR 0014.
