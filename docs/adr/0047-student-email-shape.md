# 0047 The student address shape is a typo check, not a source of grade or role

Status: accepted, 2026-12-18. Refines ADR 0016 and ADR 0039.

## Decision

Owner asked that Gatsby "incorporate the email prefixes we have". Nothing in code or ADRs defined a prefix, so the pattern was read from data: the 96 active students in the pilot Canvas course (aggregate classes only, no addresses printed) and the people rows on `students.esuhsd.org` in production (one self-signed student).

Every address fits `^[a-z]+[0-9]{4}$`. The letters start with the student's last name, followed by the first name or a prefix of it (92 of 96; four differ, plausibly preferred names or compound surnames). The four digits are the last four digits of the eight-digit SIS ID in Canvas (96 of 96), spread evenly from 0000 to 9999. They are not a graduation year, a birth year or a grade, and the one production student fits the same shape. The shape also cannot tell staff from students, because staff already have their own domain, `esuhsd.org`.

So nothing is derived from the address. `claim_person()` and the roster import are unchanged: an off-roster student still arrives with a null grade (ADR 0016 amendment) and teachers or the import set grade. What the pattern is good for is catching typos before a code is mailed to an inbox that does not exist, such as a bare first name or a student who forgot the four digits.

`schools.student_email_shape` holds a local-part regex for the school's student domains, set by migration `20270104100000_student_email_shape.sql` to `^[a-z]+[0-9]{4}$` for the school on `students.esuhsd.org`. `sign_in_domains()` now returns it with each student domain, `offShape()` in `src/features/auth/email.ts` tests an address against it, and the sign-in form shows "That doesn't look like a student address. Check it for a typo." under a complete address that misses the shape. The line is a hint only: Continue stays enabled, `sign_in_check()` and `claim_person()` ignore the shape, and a bad pattern in the school row turns the hint off.

## Why

The shape is school data, not code, because other districts name students differently (ADR 0039, no school literals in code). A hint instead of a refusal because the district can issue an address that breaks the pattern, and a student locked out at the first screen costs more than a typo. Grade stays out of the address because the digits carry none; the SIS ID prefix might correlate with entry year, but it is not in the address, so the only honest source of grade is the roster, Canvas or a teacher.

## Consequences

Live sign-in for any `students.esuhsd.org` address already works without this change (ADR 0016 amendment); this only adds the hint. Operators may set `student_email_shape` per school; it is not one of the locked domain columns, since it never decides who may join, and school admins cannot edit it (only an operator or a migration can), so the pattern is trusted: keep it lowercase, anchored and simple. When a domain is shared by schools with different shapes, the larger pattern wins.
