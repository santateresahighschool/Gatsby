# 0084 A student promoted off a waitlist gets one push, "You got a spot"

Status: accepted, 2026-12-19. Extends 0017 (web push reminders).

## Decision

When a waitlisted signup is promoted to confirmed, by a cancel, an adviser's promote or a raised capacity, the student gets one web push titled "You got a spot: <shift> <day time>" that opens the shift. Every promotion path already stamps `signups.promoted_at`, so the hourly reminder sender finds the stamp (last 12 hours, shift not yet started) instead of each path calling out. The sender claims it in `reminder_sends` with kind `promoted`; the primary key is the exactly-once guarantee and the claim row is the sent marker.

Only students who turned notifications on have a subscription, so nobody new is contacted. The cost is that the push can arrive up to an hour after the promotion, which is the same cadence as every other reminder.

The promoted sweep holds in the same quiet hours as the reminder sweep (before 7 AM and from 9 PM school time, `isQuietHour`). A held promotion is not claimed, and the 12 hour window lets the first run after 7 AM send it.
