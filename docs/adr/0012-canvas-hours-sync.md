# 0012 Canvas hours sync: Gatsby manages the hours assignments with Mr. Pham's personal token, no writes yet

Status: accepted, 2026-12-18. Owner decision (Josh) recorded the same day, and reframed the same day after learning the first semester had just ended. Answers the feasibility check left open in ADR 0011 (flow 5).

## What we found

Checked with read-only calls (GET only) using Mr. Pham's personal access token. No write was attempted and no student names, grades or emails are recorded here, only counts and shapes.

- The district Canvas is `https://esuhsd.instructure.com`. Santa Teresa HS is account 22 under it.
- The token authenticates as a teacher (`TeacherEnrollment`, all four sections of the current ASB and Leadership course). In that course Canvas reports `manage_grades: true` and `view_all_grades: true`, which are the permissions the grade-write endpoint checks.
- The current course has 96 students. It already has a 20-point manual assignment named "Hours Tracking" in an "Hours" group, with no submission type, so the teacher types the score by hand today. That assignment holds semester 1 and Gatsby leaves it alone (see Decision).
- Every one of the 96 students has a Canvas `email` and `login_id` on `students.esuhsd.org`, plus a `sis_user_id`, all visible to the teacher. The student Google address used for Gatsby sign-in (ADR 0003) can therefore be matched to a Canvas user by lower-cased email, with `sis_user_id` as the fallback.
- Rate limits are generous for this job: the bucket is 700 units and a user lookup costs about 0.07, so writing a full class is a few units.

## What writing looks like

Creating the assignment is one `POST /api/v1/courses/:course_id/assignments` (points possible, group, no submission type, unpublished or muted until Mr. Pham says otherwise). Then one call per student: `PUT /api/v1/courses/:course_id/assignments/:assignment_id/submissions/:user_id` with `submission[posted_grade]` set to the score. It sets an absolute value, so retrying or replaying is safe. For many students at once there is `POST /api/v1/courses/:course_id/assignments/:assignment_id/submissions/update_grades` (async, returns a progress object). Neither the assignment creation nor the score write is proven: both wait for the go-ahead and then a first, confirmed, single-student push with Mr. Pham watching.

## Decision

Canvas integration with Mr. Pham's Canvas is confirmed feasible, and Gatsby will build it. The first semester has just ended, so the existing scores are history: Gatsby never edits them. From here on Gatsby is Mr. Pham's full Canvas manager for service hours. It creates the hours assignments itself (for example one per semester or grading period) and pushes scores to those, so he manages everything through Gatsby and never has to open Canvas for hours.

- **Credential:** Mr. Pham's regular personal access token. No district developer key and no LTI. The token is a server-side secret only: kept encrypted in the Supabase project, used only by a server job, never in the browser, never logged, never committed. When it is reissued, give it an expiry.
- **Existing scores are never touched.** The semester 1 "Hours Tracking" assignment and every score on it stay exactly as Mr. Pham left them. Gatsby neither fills blanks in it nor overwrites it.
- **Scope of writes:** only assignments Gatsby itself created in the "Hours" group of the ASB and Leadership course, which it records by Canvas assignment id. Gatsby never edits any other assignment, group, or course. Whether it covers other courses is still to ask.
- **Matching:** by lower-cased `students.esuhsd.org` email, `sis_user_id` as fallback.
- **Scoring:** 25 verified hours earns full points (20/20 on a 20-point hours assignment). Score = min(verified hours / 25, 1) x 20, linear, capped at 20. The rule lives in Gatsby, and Canvas only sees the number. After a push, an hours change marks only that student as stale.
- **Nothing is created or written in Canvas for now.** Creating assignments and writing scores both wait for a later go-ahead from Josh. Until then Gatsby only reads.
- **Fallback needing no permission:** a CSV export in Canvas Gradebook import format that the teacher uploads, if tokens are ever blocked.

## Open consequence

Gatsby owns the hours assignments it creates, so Mr. Pham should not hand-edit those scores in Canvas, because the next push would replace them. Hours corrections are made in Gatsby, where each edit writes a ledger entry with a reason (ADR 0011, flow 3).

## Why

The need is real (the teacher retypes hours into Canvas today) and the blocking questions turned out small: the grade permission exists and identity matching works on the first try. Creating its own assignments removes the hand-entered-scores problem entirely, since there is nothing to overwrite. The personal token is one Canvas setting away from stopping and can act as Mr. Pham everywhere, which is acceptable for one supervised teacher and is why it stays server-side with an expiry.

## Do now and ask

- The token pasted into this project's chat and used by agents is a full teacher login. Mr. Pham should revoke it in Canvas (Account, Settings, Approved Integrations) and issue a new one with an expiry when the server job is ready.
- Ask Mr. Pham: the assignment cadence (one per semester or per grading period); whether new assignments should be published and scores posted to students immediately or stay muted; the points value and group; and whether it is only ASB and Leadership or every course.
- Unproven: creating an assignment and the score write. Both are settled by the first confirmed push of one student, after the go-ahead.

## Revisit if

Other schools adopt Gatsby: then a district developer key with OAuth2 (or LTI 1.3) replaces the personal token.
