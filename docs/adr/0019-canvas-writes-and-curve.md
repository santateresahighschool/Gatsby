# 0019 Canvas writes behind a confirmed batch, and the median curve

Status: accepted, 2026-12-23. Supersedes the no-writes rule and the 25 hour goal of ADR 0012, and amends the score rule of ADR 0015. Owner decision (Josh) recorded the same day; the median was confirmed to land between 12 and 18 hours on last term's real data.

## Decision

Gatsby writes Spring grades to the "Hours" group of the ASB course, and only through assignments it created itself. Semester 1 "Hours Tracking" (Canvas assignment 1240350) stays hand-graded forever: a database check constraint (`canvas_never_s1`) refuses that id.

The curve:

- The target T is the median of verified term hours of the students in the curve, clamped to 15 to 30 hours and rounded to the nearest quarter hour.
- Points are `floor(20 * h / T + 0.5)`, capped at 19 below T and 20 at or above it, so nobody sees full points before reaching the target. Zero hours is blank in Canvas until the term is frozen, then 0.
- In the curve: active students, linked to Canvas, still enrolled in the course, enrolled within 14 days of term start. Teachers, staff and disabled students never count. A student who left the course is excluded and gets no push.
- A student who enrolled later is a transfer. Their target is T times their share of the term's weekdays, never under half of T. They are not in the median.
- T is live during the term and frozen at term end (`freeze_curve`, hourly job once). Until 40 percent of the term has passed the previous term's frozen T is the basis. A teacher can freeze early or unfreeze with a required reason, and the hourly job never freezes again after a manual unfreeze.
- A teacher can excuse a student or fix a score with a required reason (`canvas_overrides`), and clear it.

Nothing reaches Canvas without a confirmed batch:

- `preview_canvas_batch` compares what Canvas holds (passed in by the server, read from Canvas) with what Gatsby would send and files each student as new, up, down, drift (Canvas differs from what Gatsby last sent), unchanged, unlinked or left. It stores the snapshot of Canvas values as the batch's "before". The same batch id returns the stored preview.
- `confirm_canvas_batch` refuses a preview older than 10 minutes (`preview_stale`), refuses when a chosen student's Canvas value moved since the preview (`canvas_changed`), refuses a second batch while one is sending (`batch_in_flight`), and by default pushes new, up and down but never drift.
- The worker claims pushes only of a confirmed batch, between 7 a.m. and 9 p.m. school time (a batch confirmed outside the window waits for the next 7 a.m.), writes absolute scores, re-reads Canvas and reports. A push counts as sent only when Canvas holds what the batch asked for (`finish_canvas_batch`).
- `undo_canvas_batch` sends the "before" snapshot back as a new batch, blank back to blank. It is refused while another batch is sending and when a later batch pushed one of the same students (`batch_superseded`).

## Consequences

- `claim_canvas_pushes` is rewritten and `finish_canvas_push` is dropped. The server code that reads Canvas and runs the worker is separate work.
- `preview_canvas_batch` and `confirm_canvas_batch` trust the Canvas JSON the server passes in, so they are granted to the service role only and take a `p_teacher` person id instead of `auth.uid()`. The server checks `is_teacher()` with the user's own client first, then calls with the service client and the Canvas data it read itself, never anything from the browser. `claim_canvas_pushes` keeps the `feature.canvas_sync` gate from ADR 0025.
- `canvas_points` (ADR 0015) stays in the schema but nothing uses it.

## Built

Migration `20261223100000_canvas_curve.sql`. Tests: `supabase/tests/canvas_curve.sql` (96 synthetic students) and the M8 section of `supabase/tests/pilot_rules.sql`. Typed wrappers in `src/db/canvas.ts`.
