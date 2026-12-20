# 0086 Sign-in checks cap a network at 2000 an hour, because a school is one address

Status: accepted, 2026-12-19. Supersedes the "200 checks an hour per address" figure in 0061; everything else there stands.

## Context

`sign_in_check` counts every typo, send and resend against the hashed address of the network. A school's wifi presents hundreds of students as one address, so the 201st student during an announcement was told "Too many codes" for the next hour while the rest of the school kept trying.

## Decision

The per-network cap is 2000 checks an hour. It still stops one network from walking a roster to learn who is on it, and the limits that guard cost are untouched: 5 codes an hour per email, Turnstile on the form, and Supabase's own email and one-time-code limits. The throttled message already names the time it lifts.

## Consequences

If a school ever needs more, raise the number in a new migration; do not count only sends, since the check rows are what stop roster probing.
