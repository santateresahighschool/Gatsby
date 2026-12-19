# 0057 The kiosk shows prepared codes on server time, and the scan is the claim

Status: accepted, 2026-12-18. Builds on ADR 0023.

## Decision

A shift's code is still an HMAC of `kiosk_secret` over a 30 second window (`_code_for`), and `scan_ticket` still accepts the current and the previous window, so a code lives 30 to 60 seconds. What changes is how the screen gets it. `kiosk_codes(shift)` returns the server's clock, the shift's open, start and end, and the current code plus the next two, and the screen switches codes from its own timer using the measured offset to the server's clock, so a dropped network, a sleeping tab or a wrong laptop clock cannot show a code the server no longer accepts. The migration is `20270109130000_kiosk_codes_ahead.sql`.

The screen refreshes from a plain `GET /kiosk/[shiftId]/live` that can be aborted, never from a server action. Next runs server actions one at a time, so one poll stalled by a sleeping phone or a network drop queued every later poll behind it, and a deploy invalidated the action id; both failed without a sound and the teacher had to reload. The GET polls every 10 seconds, resyncs on wake, focus, online and page show, reloads on a 401 or a redirect, says "Reconnecting" after 25 seconds of silence, and reloads itself after 3 minutes stale while online.

The scan is the claim. A scan writes a `scan_tickets` row holding `scanned_at`, valid for 10 minutes, redeemed once by one person and credited at the scan time, so a code rotating while a student signs in changes nothing for them.

`rotate_kiosk_code(shift)` gives the shift a new secret ("New code now" in the kiosk menu). Every code shown so far, a shared screenshot included, stops working at once, tickets already scanned survive, and a second kiosk on the same shift picks the new code up on its next poll.

Screenshot defense is the combination of a code life of 60 seconds at most, a ticket only one person can redeem, one open session per phone (`device_in_use`), the `off_network` flag when the school has network ranges set, and New code now.

Before the check-in window the screen shows "Check-in opens in m:ss" and no QR, because `scan_ticket` refuses it anyway. After the shift it shows "This shift has ended" with the totals and releases the wake lock.

Exit stays behind the teacher PIN, but it is a visible quiet menu on the screen now and the long press on the title is kept. The type-your-name fallback lives in the same menu.

Amendment, 2026-12-18: the menu rows that change something now share the exit PIN flow. "New code now" and "Check in by name" ask for the teacher PIN once, check it with the database, and then run (the name dialog opens already unlocked, with no second prompt), the same as Exit. "Open in a new window" and "Full screen" stay open to anyone. Before this, anyone standing at an unattended kiosk could rotate the secret. The pre-open and pre-start countdowns also round up, so they never show 0:00 for the last second before the screen changes.

## Not changed

A QR check-out after `ends_at` is refused by `scan_ticket`; students who forget get the leave-time question of ADR 0023.
