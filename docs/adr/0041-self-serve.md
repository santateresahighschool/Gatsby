# 0041 Self-serve: anyone with a school email starts a school, and the path to a working second school

Status: accepted (2026-12-18)

## Context

Gatsby has one customer, set up by hand. A second school today needs an operator to insert a schools row, type its domains, hand-load a roster and edit code for its timezone. Supabase, Linear and Vercel all let a stranger go from the landing page to a working workspace in minutes with nobody in the loop, and Gatsby is now sold as ASB management for any school, so the same has to be true here.

## Decision

- The journey is: landing CTA, sign in with a school address (Google or email code), `/start` to create a school or the `/schools` picker (ADR 0039) to join one, then a first-run checklist on the console home until every item is done or dismissed.
- Workspace means school, and clubs are groups inside it. Grades 9 to 12 only, and Gatsby stores a student's name, email and grade and nothing else.
- Anyone signed in with a non-webmail address may create a school through `create_school()`. The creator becomes its first admin, and the school's staff domain starts as the creator's own email domain and its student domains start empty, set on insert, because students come in by a join link or a roster and never by sharing the advisor's domain; widening them later stays an operator action under the domain lock in 0039. A district domain is shared, so the domain only filters who may join and a roster row or an invite confirms them.
- To let that first admin sign in at all, `sign_in_check()` now lets an address on a domain no school holds yet receive a code; a webmail address still needs a roster row.
- The creator ticks that a teacher or administrator at the school confirms the school's permission to use Gatsby, and that tick is stored with the terms version and time. Gatsby signs the California student-data privacy agreement on request through hello@antiwhisper.com.
- The bar is SignUpGenius beaten on speed: an advisor goes from the landing page to a live school with a first shift and an invite link in under three minutes, and `/start` asks only for the school name and timezone (prefilled from the browser).
- Each school has two join links an admin copies or emails, one for students and one for staff, and both name the school. A student who opens the student link with any address except a personal mailbox joins active in one tap, because the link is the confirmation a roster row would give; if sign-in already made a powerless staff row for them because they share the staff domain, the link turns it into an active student with the grade they pick. Someone who opens the staff link lands in the approval queue, and an admin approves or declines each one, since staff can be granted power. A roster row still confirms anyone with no link.
- The checklist is: import the roster by CSV or paste, invite staff, create the first event from a template, set the kiosk PIN, set the timezone and branding, and connect Canvas. Each item reads its done state from the database, never a client flag.
- Pricing is a free beta through 2027-12-31, then one flat yearly price per school, and students are always free. Settings shows "Free beta until 2027-12-31" in place of billing until the price is set.
- Every school has monthly caps on the shared paid services, enforced in SQL before the call: 500 texts and 200 photo reads (Paper In) by default, raised by an operator. An operator can suspend a school, which makes every write and sign-in there refuse with `school_suspended` while the data stays.
- Deleting a school is a request with a 30-day grace period an admin can cancel, after which an operator job removes it; data export (CSV of people, shifts and hours) is always one click. A person can delete their own account, which voids nothing in the hours ledger and unlinks their login.
- Support is mailto hello@antiwhisper.com.
- Open questions take the recommended option: caps are per calendar month in the school's timezone; the active school stays per login (0039) and a per-device choice waits for real demand.

## Ranked gaps, by what blocks a real second school

1. `/start` and `create_school()`.
2. Staff invites with the approval queue, and invite emails that name the school.
3. Roster import by CSV or paste.
4. Santa Teresa hard-coded: timezone in about 12 places, domains in `email.ts`, "ASB office" copy, Google origins.
5. Operator console, suspend, and per-school caps on texts and photo reads.
6. The onboarding checklist and an empty state on every screen.
7. Terms acceptance, data export, school deletion with grace, account self-delete.
8. Error reporting, an audit log for admin actions, a per-school email sender name, a student-side school switcher, and a status and support link.

## Consequences

- A stranger can create a school that is not real. The defenses are the non-webmail rule, the stored attestation, the caps and suspension, not a manual review.
- ADR 0009's one deployment per school is superseded for new schools: every school lives in one deployment, and a subdomain is cosmetic.
