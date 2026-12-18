# 0038 Membership and the active school, and school domains only an operator can change

Status: accepted (2026-12-18)

## Context

Gatsby assumed one login is one roster row in one school. `claim_person()` and `sign_in_check()` picked a person by email and a school by domain with `limit 1` across schools, and `current_school_id()` read the only row a login had. That breaks the first time a district domain covers several schools (ESUHSD covers every East Side school) or one person belongs to two schools. A school admin could also, in principle, widen who may join by editing its own domains, and the signed-out `front_page_shifts()` read every school's shifts.

## Decision

- A membership is one (login, school, person) row in `memberships`. One login may have several; each points at that school's person row, which is still the place roles, grants and hours hang off.
- The active school is the membership whose person row holds `people.auth_user_id`. It lives in the database, never in a cookie, and `switch_school()` moves the link in one transaction, so every existing `auth_user_id = auth.uid()` lookup and RLS helper keeps answering with exactly one row for the school in use. Two devices share the active school; that is the price of touching no existing function.
- An email domain only filters who may join. A domain that matches one school keeps the pilot's behavior: students join active and staff join with no power, so Santa Teresa sees no picker and no change. A domain shared by several schools raises `pick_school`, `/schools` lists only the schools that domain may join (plus the login's memberships), and a pick that no roster row confirmed is created pending until an admin there approves it. A roster row with the login's email, in any school, is linked as a membership at sign-in.
- `current_school_id()` returns a school only for an active membership, so a pending or disabled row reads nothing.
- `student_domains` and `staff_domains` change only through an operator (service role or a direct database session): column grants exclude them and a trigger raises `domains_locked` for any request carrying a signed-in or anon JWT, even through a definer function. A check constraint refuses webmail domains (gmail.com, outlook.com, yahoo.com, icloud.com and the rest in `is_webmail_domain`) as school domains; a personal address can still be on a roster.
- `front_page_shifts(p_slug)` reads one school, defaulting to `sths`. The sign-in form's typo fixer reads domains from `sign_in_domains()` instead of code.

## Consequences

- Deleting a person row deletes its membership, so an undo that removes imported people nobody is signed in as can remove a row a login holds as an inactive membership.
- The switcher is reachable from the console palette and from the pending page; a student-side entry point waits until a second school is live.
