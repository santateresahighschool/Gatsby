# 0027 Email-code sign-in, and a public front page that says what Gatsby is

Status: accepted, 2026-12-18. Refines 0003 and 0016. Together with 0022 (Google Identity Services button, PR #11) this is the full sign-in decision.

## Decision

The home page `/` is public. It carries one plain statement of what Gatsby is for (volunteer shifts and hours for Santa Teresa High School ASB), a four-line How it works, the next real shifts, and sign-in with an emailed six-digit code and Google, all readable signed out. `/privacy` and `/terms` are public too and linked from its footer. Signed-in visitors are redirected to their role home on the server, and a visitor who is signed out is never redirected away from these three pages. Google rejected the OAuth brand check because the home page was not clearly public and explained nothing, the privacy policy was thin, and the icon looked like Google's G, so this is deliberately the page a reviewer can understand in ten seconds.

Sign-in is a six-digit code, not a magic link, because district mail scanners pre-click links and burn them and links from Mail on iOS open Safari instead of the installed app. `sendCode` first asks `sign_in_check` (anon RPC, security definer) whether the address may sign in, in the same order as `claim_person()`: a roster row with that exact email wins (a disabled row is refused), then the school's student and staff domains, otherwise `domain_not_allowed`. It throttles at 5 sends per email per hour and 200 checks per hashed IP per hour, stored in `sign_in_attempts` and pruned after a day. Only then does Supabase email the code through Resend (custom SMTP, sender Gatsby <signin@ourgatsby.com>). `verifyCode` calls `verifyOtp`, then `claimAndRoute()`, then redirects to `next` only when it is a same-origin path the role may open (`safeNext`), otherwise to the role home. The code step is one input that accepts paste and autofill, auto-submits at six digits, shakes on a wrong code, locks for 60 seconds after five wrong ones, and keeps its place through `?step=code&email=`.

Deviation from the spec: an unknown student-domain address is `ok`, not `not_on_roster`, because migration 20261218130000 now makes it an active student on first sign-in. `front_page_shifts()` returns only the title, start and open spots of published shifts in the next 14 days, never people.

The wordmark draws once per browser session as a thread (an SVG arc, a loop and a taut hairline). It animates `stroke-dashoffset`, the one exception to DESIGN's transform-and-opacity rule, is skipped by any key or tap, and never plays under reduced motion. The same arc, looping, replaces the spinner while a code sends.

## Why

A first-time visitor, a student on a phone and a Google reviewer all land on `/`, and DESIGN already sanctions one plain sentence there. Real shifts under it show what the app is without marketing words. The precheck keeps strangers from spending the 100-a-day email quota.

## Consequences

- Migration `20261224070000_email_sign_in.sql` must be applied to the live database after merge. Until then `sendCode` skips the precheck (Supabase's own limits still apply) and the Next up strip hides.
- Supabase Auth needs 6-digit OTP, 600s expiry, and the Magic Link and Confirm signup templates carrying `{{ .Token }}` with subject `{{ .Token }} is your Gatsby code`.
- `src/lib/supabase/types.ts` does not know the two new RPCs; `untyped-rpc.ts` is deleted when the types are regenerated.
- The app icons are not changed here. A follow-up swaps in the logo Josh picks from the three options.
