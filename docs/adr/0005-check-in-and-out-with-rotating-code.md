# 0005 Check in and out with a rotating code, kiosk as fallback

Status: accepted, 2026-12-17

## Context

The old codebase recorded attendance as yes or no with fixed hours per shift. The after-school help program needs real time-in and time-out, which is what the paper sheet records today, and every serious competitor now treats QR in-and-out as table stakes.

## Decision

- The teacher opens kiosk mode on a laptop or projector. It shows a code that rotates every 30 seconds, so a screenshot shared in a group chat is useless by the time it lands.
- A student scans it once to check in and again to check out, on their own phone. The phone is the primary path.
- A type-your-name fallback on the kiosk serves students without a phone, and the teacher can add or fix any session by hand.
- Each event picks a credit rule: fixed hours per shift, or actual minutes present clamped to the shift window.
- Drop-in events (after-school help) let a rostered student check in without signing up first; the session creates the signup.
- A student who forgets to check out is closed automatically at the shift's end and lands in triage for the teacher, instead of earning open-ended hours.
- Check-in opens 15 minutes before the shift. One device per student per shift, and the teacher can clear a device with a reason.

## Later

Geofenced self check-in, offline kiosk sync and an attendance-only credit rule that awards no hours.
