# 0017 Reminders go through the calendar and web push, and SMS waits for verification

Status: accepted, 2026-12-18. Owner decision (Josh). Supersedes the channel part of [0014](0014-reminders-by-text-and-leaderboard-visibility.md); the leaderboard part of 0014 stands.

## Decision

Every US text provider requires carrier business verification before it will deliver, and for the pilot the school has no entity ready to register. So the pilot sends no SMS. Reminders use two channels that need no verification and no account beyond the one a student already has.

The first is add to calendar. After a student is confirmed on a shift, Gatsby offers a Google Calendar link (students sign in with Google school accounts) and an .ics download that works in any calendar. The file alerts one day and two hours before the shift, with times in the school's zone and the event title and location. This needs no sign-up for notifications, so it works for every student on every phone.

The second is web push for students who install the app. The Hours tab has a Remind me switch that subscribes the browser. An hourly job asks the server to send a 24 hour and a 2 hour reminder for each confirmed signup, once each. A student who signs up inside the last 24 hours gets only the 2 hour reminder. iPhones deliver web push only after the app is added to the Home Screen, so the switch is hidden where the browser cannot do it, and the calendar alerts cover those students.

## How it fits together

Subscriptions live in `push_subscriptions`, readable and removable only by their owner. `reminder_sends` holds one row per signup and kind, claimed before sending, so overlapping runs never repeat a reminder. pg_cron calls `send_reminders()` hourly, which posts to `/api/reminders/send` through pg_net with the CRON_SECRET header; the URL and secret sit in Supabase Vault, never in git. The route uses VAPID keys held only in Vercel and local env.

## SMS stays dormant

`person_sms`, the text functions and `enqueue_reminders` remain in the database and send nothing. Texting returns when a toll-free number or an A2P registration is verified under a legal entity, as 0014 describes; at that point a new ADR picks the provider and turns the queue on.

## Revisit if

Students without push or a calendar habit miss shifts, which would be the signal to start verification for SMS.
