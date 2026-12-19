# 0083 Wave 5 product defaults: what Josh chose for adding, reviewing, calendar edits, signups, ledger and the kiosk PIN

Status: accepted, 2026-12-19.

## Context

Wave 5 of the multi-agent run raised a batch of design questions across the teacher console, the student app and the kiosk. Josh answered each with the recommended default so builders could ship without waiting, and these choices need one place to point at so later work does not reopen them.

## Decision

Assign gets a direct Add to shift beside Ask, so an adviser who already knows who is coming can put them on the shift without waiting for a reply. Student hour requests and This-is-wrong reports both go into the Review queue, where the adviser approves or rejects them and a rejection carries a reason. The calendar edits and moves shifts, and deletes only shifts with nobody signed up. A cancelled signup stays visible, greyed, with the time it was cancelled, and a cancellation less than 24 hours before the shift is flagged late. When a waitlisted student is promoted, the promoted student gets a push. A shift-clash Switch signs the student up for the new shift before dropping the old one, and one Undo reverses both. The hours ledger greys rows from earlier terms under a divider instead of hiding them. Advisers rename students inline. The Review List and Grid views get hours adjustments and the j/d/a keys the deck already has. The calendar gets jump-to-date, a message on an empty week, and drag to size a shift. The kiosk PIN can be changed by anyone who knows the old PIN, and any signed-in adviser of the school can reset it.

## Consequences

Every request that changes someone's hours now passes through one queue, so the adviser has one place to clear and every decision has a reason on record. Switching shifts never leaves a student on neither shift, at the cost of a brief moment on both. Deleting only empty shifts means a shift with signups has to be emptied or edited first, which protects students from a silent drop. Resetting the kiosk PIN is open to every adviser of the school rather than one owner, trading a little control for never having a tablet locked out because one teacher is away. Rejected: per-feature settings for these choices, since none was asked for and each adds a switch nobody would find.
