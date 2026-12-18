# 0052 Pricing: students free forever, schools free in a limited beta, districts by contact

Status: accepted, 2026-12-18. Supersedes the "Gatsby stays free for now" paragraph of 0045; the rest of 0045 stands.

## Decision

Students use Gatsby free forever. Schools join free during a limited beta, by signing up and verifying their school at `/start` (ADR 0041). A district that wants every school on Gatsby talks to us, and its price is set in that conversation. No list price is published anywhere, so `/pricing` shows "$0" for students, "Free" for the beta and "Contact us" for districts, and nothing else on the site names a number.

"Talk to us", on the front page and the district column, opens the Cal.com booking link held in `NEXT_PUBLIC_CALCOM_URL` (a 15-minute "Gatsby intro" call) in a new tab, and falls back to a mailto to hello@antiwhisper.com with the subject "Gatsby intro" while that variable is unset, so the button is never dead.

"Talk to us" became "Book a call with Antiwhisper", so a visitor knows the call is with the company that makes Gatsby; it opens https://cal.com/antiwhisper/15min by default, `NEXT_PUBLIC_CALCOM_URL` can override it, and the mailto fallback is gone.

## Why

The owner wants schools in now and a price only once a district asks for one; a published list price would anchor that conversation before there is proof to stand on, and the earlier "free for now" line left visitors with no page answering what Gatsby costs.
