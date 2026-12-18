# 0012 Canvas hours sync: feasible, start with a scoped push, move to a district developer key

Status: accepted, 2026-12-18. Answers the feasibility check left open in ADR 0011 (flow 5).

## What we found

Checked with read-only calls (GET only) using Mr. Pham's personal access token. No write was attempted and no student names, grades or emails are recorded here, only counts and shapes.

- The district Canvas is `https://esuhsd.instructure.com`. Santa Teresa HS is account 22 under it.
- The token authenticates as a teacher (`TeacherEnrollment`, all four sections of the current ASB and Leadership course). In that course Canvas reports `manage_grades: true` and `view_all_grades: true`, which are the permissions the grade-write endpoint checks.
- The current course has 96 students. It already has a 20-point manual assignment named "Hours Tracking" in an "Hours" group, with no submission type, so the teacher types the score by hand today. All 96 students already have a score. This is the exact slot Gatsby would fill.
- Every one of the 96 students has a Canvas `email` and `login_id` on `students.esuhsd.org`, plus a `sis_user_id`, all visible to the teacher. The student Google address used for Gatsby sign-in (ADR 0003) can therefore be matched to a Canvas user by lower-cased email, with `sis_user_id` as the fallback.
- Rate limits are generous for this job: the bucket is 700 units and a user lookup costs about 0.07, so writing a full class is a few units.

## What writing looks like

One call per student: `PUT /api/v1/courses/:course_id/assignments/:assignment_id/submissions/:user_id` with `submission[posted_grade]` set to the score. It sets an absolute value, so retrying or replaying is safe. For many students at once there is `POST /api/v1/courses/:course_id/assignments/:assignment_id/submissions/update_grades` (async, returns a progress object). Canvas requires `manage_grades` on the course, which this token has. The permission is a strong yes on paper; the write itself is unproven until a first, confirmed, single-student push is done with Mr. Pham watching.

## Decision

Yes, Canvas sync is feasible and Gatsby will do it, in three steps that each work without waiting for the next.

1. **Now (pilot): one teacher, one assignment, push on confirm.** Gatsby keeps a single Canvas token as an encrypted server-side secret in the Supabase project, never in the browser or in git, and only a server job may use it. The job reads the roster, maps students by email, and writes only to the one assignment Mr. Pham picks. It never edits assignments, groups, or any other course. Every push shows a diff (student count changed, old and new score) and waits for the teacher's tap, because Gatsby overwriting 96 hand-entered scores is the surprising part, not the API. After that first push, an hours change on the ledger marks only that student as stale and the next push sends only stale students.
2. **Fallback that needs no permission at all:** a CSV export in Canvas Gradebook import format (SIS login ID plus the assignment column) that the teacher uploads in Canvas. If the district ever blocks tokens, the flow still works with one extra click.
3. **Production: a district developer key with OAuth2, scoped.** Each teacher authorizes Gatsby once and Canvas issues a refreshable token tied to that teacher, limited to the few endpoints we call (read courses, users and assignments; write one submission). This replaces the personal token. LTI 1.3 with Assignment and Grade Services is the later, bigger step: it gives roster and grade passback with Clever or ClassLink style district approval, and is only worth it once more than one school uses Gatsby.

How hours become points is the teacher's rule, kept in Gatsby and not in Canvas: score = min(credited hours / required hours, 1) times the assignment's points, with required hours set per course. Canvas only ever sees the number.

## Personal access token versus developer key versus LTI

A personal access token is the teacher's own login in token form. It works today, needs no one's approval, and can write anything that teacher can write, including every course and every student record in his account. It is also one Canvas setting away from stopping: the district can disable user-generated tokens or force an expiry, and Instructure's guidance is that apps used by others should use OAuth2 instead. It is fine for a supervised pilot and wrong for a product.

A developer key is created by a district Canvas admin (Admin, Developer Keys), which is an ESUHSD IT action, not something the school or the teacher can do. It gives per-teacher consent, scoped endpoints, expiring tokens, a revoke button, and an audit trail. It is the right production shape.

LTI 1.3 is also approved by the district, usually through its tool review and a student data privacy agreement, because it appears inside Canvas and sees rosters. It is the best fit for several schools and the heaviest ask.

## Why

The need is real (the teacher retypes hours into Canvas today) and the blocking questions turned out to be small: the permission exists, the target assignment exists, and identity matching works on the first try. The risks are about trust, not technology: a token that can read 96 minors' records sitting in an app, and an automatic write over a teacher's gradebook. So the pilot is narrow, confirm-first and reversible (Canvas keeps a grade history), and the real fix, a scoped developer key, is requested from the district in parallel.

## Do now and ask

- The token pasted into this project's chat and used by agents is a full teacher login. Mr. Pham should revoke it in Canvas (Account, Settings, Approved Integrations) and issue a new one only when the pilot server job is ready, then set an expiry.
- Ask Mr. Pham: may Gatsby write to the "Hours Tracking" assignment for the pilot; how many credited hours equal full points (and is it per grading period or per year); should Gatsby overwrite existing scores or only fill blanks; should scores post to students immediately, since the assignment is currently muted; which sections count, and does he want every course or just ASB and Leadership.
- Ask Mr. Pham to introduce us to ESUHSD IT or the Canvas admin and ask them: can they create a developer key for Gatsby with the scopes we list; is a student data privacy agreement required for a tool that reads rosters (Gatsby holds only student email, a Canvas user id and hours); do they restrict or expire personal tokens; and do they prefer LTI 1.3 for new tools.
- Unproven: the actual write, and whether Mr. Pham's token is limited by any scope. Both are settled by the first confirmed push of one student.
