# 0004 Integrity lives in Postgres

Status: accepted, 2026-12-17. Carries forward ADR 0002 of the old codebase.

## Decision

Every rule that protects a count or a credit is enforced by constraints and SECURITY DEFINER functions in Postgres, each failure raising a named error code that the UI turns into warm copy. The requirements, all proven necessary in the old pilot:

- Capacity holds under 200 simultaneous taps (row lock plus a check that confirmed is between zero and capacity).
- The waitlist is first come, first served, and the first in line is promoted automatically and notified when a spot opens.
- A student cannot hold overlapping shifts unless a teacher overrides it, and the override is recorded.
- Shifts can be restricted to grades, published later, and close to signups a set time before start.
- Students cannot cancel after a shift starts. Cancelling a full shift with a waitlist is framed as handing the spot to the next person.
- Signup requests are idempotent through a client request id.
- Shrinking capacity below the confirmed count is refused; nobody is silently bumped.
- A waitlisted student cannot be marked present, and the same session cannot be credited twice.
- Un-marking attendance voids the hours entry instead of deleting it. Future-dated entries do not count.
- Deleting an event with history archives it instead.
- Recurrence follows the school's timezone, including daylight-saving gaps, and skips no-school days.

## Consequences

The app server can be simple and the UI can be optimistic, because the database refuses anything wrong.
