# 0024 SignUpGenius import, with one sanctioned exception to the append-only ledger

Status: accepted, 2026-12-18. Extends 0013 and 0015.

## Context

Mr. Pham ran the fall term on SignUpGenius: 1,367 rows of students and staff signing up, hours that were already graded into S1 Canvas, and a pile of fake demo people still in the production database. Gatsby launches on 2027-01-05 and has to start with that history in place, correct to the quarter hour, and with a way back if the import turns out wrong. The importer is split in two: the CLI in `src/features/import` cleans the file and builds a plan, and this migration holds the SQL that stages, applies, undoes and locks it. Nothing in the database reads a file or calls Canvas.

## Decision

The ten decisions below are the defaults taken for the SignUpGenius spec; the starred ones can be flipped by Pham on the review screen before apply.

1. Fake-time rows become grants. A row is a grant when its task matches `\d+(\.\d+)? Hours?`, is a known stipend, or starts at `12:00 am`. Grants import as `hours_entries kind='manual'` with the task as reason, no shift and no signup.
2. The 21 staff "duplicates" are stipends split in two rows. Default (starred): combine each pair into one 30 hour entry, which matches the SUG totals.
3. The `Example Event` (55 students, 0.25 h) was Pham's practice signup. Default (starred): skip it and say so on the review screen, because crediting then voiding 55 ledger rows would leave permanent noise.
4. AM/PM slips (7 rows, 84 h) are imported faithfully and flagged, since S1 grades were computed from them. Default (starred): keep the SUG hours.
5. Student phones are dropped at parse time and never reach the plan or the database. Staff phones prefill `person_sms` with the opt-in and confirmation left empty, so nobody is texted without consent. After apply the phones are also removed from the stored plan.
6. Two students who left the class import as `status='disabled'`, keeping their history without letting them sign in.
7. Personal addresses become link cards, not people. A plan with an unresolved link card is refused with `unresolved_link_card`.
8. The display name is the one the student typed in SUG with casing repaired, and the Canvas name only for roster students with no SUG rows. The Canvas user id lands in `canvas_links`.
9. Undo is a hard delete while the run is provisional (`applied`) and a ledger void after it locks. A run locks when Pham presses Lock or automatically at 2027-01-05 00:00 PT (a pg_cron job that removes itself).
10. The demo purge is its own step, never undoable, and only touches rows reachable from people whose email ends in `.example`. It refuses with `demo_has_real_activity` if a real person has a signup, session or entry on a demo shift, and rolls back if any delete count differs from the count taken first.

### The ledger exception

The hours ledger stays append-only (0013): `hours_entries_immutable` still rejects every update beyond voiding and every delete, raising `ledger_is_append_only`. The one new path is a delete when the transaction setting `gatsby.ledger_delete` equals the row's `import_run_id` (set only inside `undo_import` while the run is `applied`) or equals `demo` for a row of a `.example` person (set only inside `purge_demo`). The setting is transaction-local, both functions are security definer and not executable by `anon`, and `purge_demo` is service role only. A locked run can no longer delete: its undo voids the entries with the reason, and removes future signups through `_remove_signup`.

### Design notes

- A staged plan is `import_runs.plan`, version 1, with people, links, events, shifts, signups, entries and an `actor_email` for service-role calls. Dates are school wall-clock strings and Postgres converts them with `schools.timezone`.
- Every imported row carries `import_run_id` and a unique `import_key`, so `import_apply` is idempotent: a second apply of the same plan inserts nothing, and it can be re-applied after an undo.
- `import_apply` writes counts and ten verification queries into `import_runs.report`, including a per-person hours mismatch that must be empty.
- A source file applies once: `(school_id, source_sha256)` is unique among applied and locked runs.
- Undo while `applied` refuses with `undo_blocked` and a detail object when anything the run created has since been touched: a voided entry, a changed signup, a sent Canvas push or text, a session, a request or a ledger entry from another source. People the run created and who never signed in are deleted; others keep their row and lose the tag.
- Role `staff` and scoped admin belong to ADR 0021, so apply raises `role_staff_missing` until its constraint exists. `events.audience` is added with `if not exists` for the same reason.
- Imported fall history queues no Canvas push, because Fall 2026 has no Canvas assignment.
- `purge_demo` leaves term-wide Canvas assignments in place and only clears their fake author.

## Consequences

Pham can stage, review, apply, lock or undo the import from the console, and a mistake costs one click while the run is provisional. After 2027-01-05 the ledger is whole again: no code path outside the demo purge deletes a ledger row. The price is two audited exceptions in one trigger and a test (`supabase/tests/sug_import.sql`) that must keep them narrow.
