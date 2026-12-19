# 0067 Roster import maps the columns it is given, and grade is optional

Status: accepted (2026-12-18). Amends 0049 (grades 9 to 12 only, per row).

## Context

A school's real roster comes from an SIS, Canvas or a Sheet. It rarely has a grade column, often has student ID and period columns, sometimes uses semicolons (Excel) or "Last, First" in one column, and the parser guessed the columns with no way to correct a wrong guess.

## Decision

- A blank grade no longer rejects a row. `_roster_scan` lands the student with no grade, who gets one from the student's own page (an admin edit) or by picking it through the join link, which already fills a missing grade. A grade that is given but is not 9 to 12 is still rejected as `grade`, so a typo is never dropped silently.
- After a paste or drop, the tab detects each column with one pure function, `detectColumns`, returning a field and a confidence per column from header aliases and then from what the cells look like. Student ID and period are recognised only so they are never mistaken for a name or a grade; they are not stored (ADR 0041). Detection is deterministic; a later step may send only low-confidence columns to a model.
- One screen shows the first rows with each column's field editable, a switch for whether the first row is headings, and the counts the database returns for the current mapping (new, already there, skipped with a reason each) before the one Import button. Changing the mapping re-asks the database; Undo is unchanged.
- Delimiters are tab, comma or semicolon, a BOM is dropped, and a stray empty column is hidden.

## Consequences

- A student with no grade is shown with a dash wherever the grade appears, is left out of grade leaderboards and grade pills, and can still sign up (grade rules on a shift never block a student who has none, as for any self-made student).
- Student ID and period stay out of the database until a feature needs them.
