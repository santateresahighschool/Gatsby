# 0016 Real school domains, and a pre-registered email wins before the domain check

Status: accepted, 2026-12-18. Refines ADR 0003 and ADR 0013.

## Decision

The STHS school config uses the real ESUHSD domains: `students.esuhsd.org` for students and `esuhsd.org` for staff. The staff domain was not confirmed against a Canvas login and is the district default; change `staff_domains` if a teacher's address differs.

`claim_person()` now looks for a roster row with the signing-in account's exact email first, in any school, and links it with whatever role and status the row has, so a teacher on a personal Gmail who was pre-registered lands as a teacher and not as refused. Only when no row matches does the domain check run: a student-domain email that is not on the roster is refused as `not_on_roster`, an unknown staff-domain email becomes a pending teacher, and any other domain is refused as `domain_not_allowed`. A disabled row still refuses.

The seed's invented people keep their invented addresses. Domains gate only new sign-ins, so nothing in existing rows changes.

## Why

Google sign-in is live with real school accounts, and the two people who must be teachers on day one cannot be guaranteed to sign in from a school address. Matching the pre-registered email first keeps the roster as the single authority over role.

## Amendment, 2026-12-18: open student sign-in

Migration `20261218130000_open_students.sql`: a student-domain email that is not on the roster no longer refuses as `not_on_roster`; `claim_person()` inserts an active student with no grade, named from the Google profile. Staff-domain unknowns stay pending teachers and other domains stay `domain_not_allowed`. A student row may therefore have a null grade (`people_check` now only forbids a grade on teachers). Leaderboard visibility is unchanged.
