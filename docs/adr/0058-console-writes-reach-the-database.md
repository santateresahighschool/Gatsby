# 0058 Teacher console writes reach the database through the batch functions

Status: accepted, 2026-12-18.

## Decision

Every write on the staff console is a server action that calls one Postgres function and reads back the result, and the screen is optimistic only while that call is in flight. Marking present or absent, removing, adding to a shift and adding hours go through `bulk_review`, `bulk_remove`, `bulk_add_to_shift` and `bulk_add_hours`, so each one is a batch that `undo_batch` can take back whole; check-in and check-out times go through `teacher_set_session`, and a grade through `public.set_student_grade(p_person_id, p_grade)` in migration `20270109150000_set_student_grade.sql`, a definer function that only a teacher of the student's own school may call and that refuses a grade the school does not offer; Undo is the same call with the old grade.

The database is the judge. A row it skips, such as marking a shift that has not started, is put back on screen with the reason in plain words, and a change that never reached the server is never left standing. The ids of new signups and hours entries come back from the batch, so a reload shows exactly what Undo would act on.

The Text tab is gone because no send path exists behind it, and a button that only says "Texted" is a lie. The student goal and the peek Hours stay read-only until the server has a command for them.
