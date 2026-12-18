# 0030 Staff lens: duties home, supervision, view-as, staff email and pay periods

Status: accepted, 2026-12-18. Owner decision (Josh), recommended options taken from the staff spec, for Mr. Pham's launch on 2027-01-05. Builds on ADR 0021 for roles, grants and `can()`, on ADR 0026 for audience, pay and cancelled shifts, on ADR 0020 for texts and on ADR 0025 for keys. This record is written by the staff home task and grows through "Later amendments" as supervision, view-as, staff email and pay periods land.

## Decision

Staff get their own phone surface at `/duties`, never a mode of the student app, and it mirrors the student shape so the design system is shared while the three tabs become Duties, Open and Hours, which means a student and a staffer never see each other's tab bar. Duties puts the next duty on top with its place and a Drop button and lists the rest by day, Open lists the staff and both shifts of the next thirty days by day with chips for All, Paid, This week and one per event family derived from titles, and Hours is a placeholder until the staff hours task lands. At 1280 px the same page sits centered at 560 px, because a staffer on a laptop is still doing the same small job.

Where a person lands is one function, `homeFor`, so sign-in and every wrong-surface redirect agree. An admin goes to `/teacher`, a student goes to `/shifts`, a plain staffer goes to `/duties`, and a staffer whose grants open the console goes back to whichever surface they used last, which the proxy records in the `gatsby_surface` cookie (`duties` or `console`, httpOnly, one year) whenever a signed-in visitor opens either one. The guards `requireTeacher`, `requireStaff` and `requireStudent` each send a wrong visit to that person's own home, which never routes back into the same guard, so a student on `/duties` lands on `/shifts` and a staffer on `/shifts` or `/teacher` lands on `/duties`. An admin who opens `/shifts` now lands on `/teacher` as well, which is a small loss of the old habit of peeking at the student app and is repaid when View as arrives.

`open_staff_shifts(from, to)` is security definer and raises `not_staff` unless the caller is active staff, and it returns only published, uncancelled, future shifts with audience `staff` or `both` on unarchived events, each with its counts, pay, the caller's own signup and slot, and `clash_title`, the title of the caller's overlapping active signup, so the UI shows the clash inline instead of a Claim button and the existing overlap check in `sign_up` refuses the same claim if anyone gets past the UI. Claiming reuses `sign_up`, so two staff racing for the last spot end with one confirmed and one on the waitlist, exactly as students do.

Dropping goes through `staff_drop(signup, reason)`, which asks for a reason when a confirmed duty is dropped inside the cutoff before its start, 48 hours unless the school sets `staff.drop_cutoff_hours` in its settings, while a signup made in the last five minutes never needs one, so the Undo on a fresh claim always works without a prompt. `cancel_signup` enforces the same rule for staff and raises `reason_required`, so the older path cannot be used to skip it, and `undo_staff_drop` restores a drop the staffer just made. A late drop writes a row to `staff_alerts`, which the admins' Today view shows as a strip they mark seen through `see_staff_alert`, and that strip replaces email for now because no code path in this change emails or texts anyone.

## Known gaps

Claim and drop are proven by the SQL tests and the optimistic UI, not yet by a signed-in end-to-end run against a live database, and first paint with a thousand open shifts on a throttled connection has not been measured. The optimistic writer in `src/features/staff/use-save.ts` should move onto the console's shared `write()` once that merges. Staff still cannot check in until the kiosk work widens `check_in` to them.

## Revisit if

Staff ask to see student shifts on `/duties`, admins miss late drops because the strip is in-app only, or a school wants a cutoff that differs by event rather than one number for the whole school.

## Later amendments

Supervision, view-as, staff email and pay periods each append a paragraph here in their own PR.
