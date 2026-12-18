# 0020 Texts go through Textbelt

Status: accepted, 2026-12-18. Owner decision (Josh): stay on Textbelt's shared sender pool. Supersedes the Telnyx provider in [0014](0014-reminders-by-text-and-leaderboard-visibility.md) and the "SMS stays dormant" part of [0017](0017-reminders-calendar-and-push.md). Consent rules in 0014 still stand.

## Decision

The existing outbox (`outbound_messages`, `person_sms`, `claim_messages`, `finish_message`) stays and Textbelt becomes its sender. A route, `/api/texts/send`, is called every minute by pg_cron through pg_net with the CRON_SECRET header, claims what is due and posts each message to `https://textbelt.com/text` as urlencoded form fields (multipart is rejected) with the key from `TEXTBELT_KEY`.

- Every body starts `Gatsby:`, holds no link, and fits one 160 character segment. The database refuses anything else, and so does the sender.
- Quiet hours: texts go only from 8 am to before 9 pm school time. A text due outside that is queued for the next 8 am when it is enqueued, and the claim step checks again.
- Undo: a send waits six seconds in the outbox (`send_after` defaults to now plus six seconds), and `undo_shift_texts` cancels a teacher's unsent shift text. Verification codes skip the wait and leave no code behind once sent.
- Out of quota is its own state. The message becomes `held`, the attempt is not counted, and the sender checks `https://textbelt.com/quota/<key>` and releases held messages only when credit returns. Other failures retry up to three times.
- Reminder at T-30 minutes before a shift, for confirmed students who have not checked in yet.
- Check-out question: ten minutes after a shift ends, a student who checked in but never out (or was auto-closed) gets "when did you leave?". Replies come back to `https://ourgatsby.com/api/texts/reply` through `replyWebhookUrl`, are verified with `X-textbelt-signature` and `X-textbelt-timestamp` (HMAC SHA-256 of timestamp plus raw body, fifteen minute window), and are matched to the message by `webhookData` (our message id) with `textId` as fallback. The reply is parsed ("4:30", "430pm", "an hour ago", "just now") and becomes a row in `checkout_proposals` and a `texted_checkout` attention flag. Nothing is credited or edited until Mr. Pham accepts it (`decide_checkout_proposal`) and reviews the shift.
- Phones are never imported. A student or staff member enters their own number, ticks consent, and confirms it with a texted six digit code (`start_phone_verify`, `confirm_phone_code`; ten minute expiry, five tries, no codes during quiet hours). Nothing is sent to an unconfirmed number.

## Consequences

Textbelt's shared pool means no carrier registration and no per-entity paperwork, at the price of a sender number Gatsby does not own and a quota that must be bought; until it is, real sends are held, not lost. Replies work for US numbers only. The sender name "Gatsby" is in every body, so Textbelt does not append its own.
