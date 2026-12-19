# 0082 Switching a clashing shift is one database step that drops first and rolls back on failure

Status: accepted, 2026-12-19.

## Context

A student who opens a shift that clashes with one they hold had to go to the old shift, drop it, come back and sign up, four taps that could leave them with neither if the new shift filled in between. The brief was to sign up for the new shift first and then drop the old one, but the overlap guard on signups (migration 20261218100200) forbids holding both, so the new signup cannot go first.

## Decision

`switch_signup(p_drop_signup_id, p_shift_id, p_request_id, p_allow_waitlist)` cancels the clashing signup and then calls `sign_up` for the new shift in one transaction, so any failure (full, closed, wrong grade, a third clash) rolls the drop back and the student keeps the old shift. The sheet offers it as one tap, "Switch to this shift", when the new shift has a spot. A single Undo is the same call the other way round, landing on the waitlist again only when the dropped place was a waitlist place. The guard itself is unchanged.

## Consequences

An Undo can fail if someone took the freed spot in the meantime; the student then stays on the new shift and sees "Someone took the last spot". Both signups are ordinary rows, so reminders, hours and the waitlist promotion behave as for a drop followed by a sign up.
