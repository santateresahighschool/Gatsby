# 0012 Canvas hours sync: feasible with Mr. Pham's personal token, fill-blanks only, no writes yet

Status: accepted, 2026-12-18. Owner decision (Josh) recorded the same day. Answers the feasibility check left open in ADR 0011 (flow 5).

## What we found

Checked with read-only calls (GET only) using Mr. Pham's personal access token. No write was attempted and no student names, grades or emails are recorded here, only counts and shapes.

- The district Canvas is `https://esuhsd.instructure.com`. Santa Teresa HS is account 22 under it.
- The token authenticates as a teacher (`TeacherEnrollment`, all four sections of the current ASB and Leadership course). In that course Canvas reports `manage_grades: true` and `view_all_grades: true`, which are the permissions the grade-write endpoint checks.
- The current course has 96 students. It already has a 20-point manual assignment named "Hours Tracking" in an "Hours" group, with no submission type, so the teacher types the score by hand today. This is the exact slot Gatsby would fill.
- Every one of the 96 students has a Canvas `email` and `login_id` on `students.esuhsd.org`, plus a `sis_user_id`, all visible to the teacher. The student Google address used for Gatsby sign-in (ADR 0003) can therefore be matched to a Canvas user by lower-cased email, with `sis_user_id` as the fallback.
- Rate limits are generous for this job: the bucket is 700 units and a user lookup costs about 0.07, so writing a full class is a few units.

## What writing looks like

One call per student: `PUT /api/v1/courses/:course_id/assignments/:assignment_id/submissions/:user_id` with `submission[posted_grade]` set to the score. It sets an absolute value, so retrying or replaying is safe. For many students at once there is `POST /api/v1/courses/:course_id/assignments/:assignment_id/submissions/update_grades` (async, returns a progress object). The write itself is unproven until a first, confirmed, single-student push is done with Mr. Pham watching.

## Decision

Canvas integration with Mr. Pham's Canvas is confirmed feasible, and Gatsby will build it.

- **Credential:** Mr. Pham's regular personal access token. No district developer key and no LTI. The token is a server-side secret only: kept encrypted in the Supabase project, used only by a server job, never in the browser, never logged, never committed. When it is reissued, give it an expiry.
- **Scope of writes:** only the "Hours Tracking" assignment in the ASB and Leadership course. Gatsby never edits assignments, groups, or any other course.
- **Matching:** by lower-cased `students.esuhsd.org` email, `sis_user_id` as fallback.
- **Scoring:** 25 verified hours earns full points (20/20 on Hours Tracking). Score = min(verified hours / 25, 1) x 20, linear, capped at 20. The rule lives in Gatsby, and Canvas only sees the number.
- **Existing scores are never overwritten.** Gatsby fills blanks only. After a push, an hours change marks only that student as stale.
- **Nothing is created or written in Canvas for now.** Writes wait for a later go-ahead from Josh. Until then Gatsby only reads.
- **Fallback needing no permission:** a CSV export in Canvas Gradebook import format that the teacher uploads, if tokens are ever blocked.

## Open consequence

All 96 students currently have a hand-entered score on Hours Tracking, so a fill-blanks-only sync writes nothing today. Josh and Mr. Pham must decide how to handle existing scores (for example a fresh assignment, clearing the column once, or an explicit per-student overwrite with a diff) before the sync has any effect.

## Why

The need is real (the teacher retypes hours into Canvas today) and the blocking questions turned out small: the permission exists, the target assignment exists, and identity matching works on the first try. The personal token is one Canvas setting away from stopping and can act as Mr. Pham everywhere, which is acceptable for one supervised teacher and is why it stays server-side with an expiry.

## Do now and ask

- The token pasted into this project's chat and used by agents is a full teacher login. Mr. Pham should revoke it in Canvas (Account, Settings, Approved Integrations) and issue a new one with an expiry when the server job is ready.
- Ask Mr. Pham: how to handle the existing hand-entered scores; whether scores should post to students immediately, since the assignment is currently muted; and whether it is only ASB and Leadership or every course.
- Unproven: the actual write. It is settled by the first confirmed push of one student, after the go-ahead.

## Revisit if

Other schools adopt Gatsby: then a district developer key with OAuth2 (or LTI 1.3) replaces the personal token.
