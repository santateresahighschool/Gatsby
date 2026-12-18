# 0046 Roster import by CSV or paste is one undoable batch

Status: accepted (2026-12-18)

## Context

A second school has to get its students onto the roster without an operator. A roster row confirms a student who signs in (ADR 0039), so the import is also the school's front door, and Gatsby stores a student's name, email and grade and nothing else (ADR 0041).

## Decision

- An admin drops a CSV or pastes text from Sheets at `/teacher/students/import`. The tab parses it to name, email and grade, tolerating First, Last, Name, Email and Grade headers, tab separation, "Last, First" names and "Grade 11" or "11th", and shows how many rows are new, already on the roster and rejected with a one-word reason (name, email, grade, twice) before one Import button.
- The database judges every row, in one place (`_roster_scan`), so the preview and the import cannot disagree. Grades 9 to 12 only, addresses lowercased, a repeated address in the file counts once, and an address already on the school's roster is left alone.
- Any email domain is allowed on a roster, because ADR 0039 lets a personal address be confirmed by a roster row. Addresses outside the school's student domains are counted in the preview and the result, never refused.
- `roster_import(p_batch, p_rows)` is admin only, caps a file at 3000 rows (`too_many_rows`), inserts student rows for the caller's school and returns the counts. It reuses the `batches` table with kind `roster_import`, and the client names the batch so a retry adds nothing twice.
- `roster_import_undo(p_batch)` removes only rows of that batch that nothing has touched: no login or membership, no signup, no hours entry and nothing else pointing at them. The rest stay and the result says how many.
- The screen uses `write()` with that undo, the palette has "Import roster", and an empty students list points to it.

## Consequences

- A typo that rejects a row costs one paste, and a wrong import costs one Undo while it is fresh.
- A claimed or used row is never deleted by an undo, so history stays true.
