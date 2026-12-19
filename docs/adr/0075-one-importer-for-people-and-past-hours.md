# 0075 One importer fills students, staff and past hours, and a model only labels what the rules could not

Status: accepted, 2026-12-19. Amends 0067 (the mapper) and 0041 (what a file may carry).

## Context

A new adviser arrives with a SignUp.com premium report, a Sheet or a Forms export, and wants every person and every hour already earned on the platform in one sitting. The importer took students only, name, email and grade, and dropped everything else.

## Decision

- One importer serves both tabs of the People page. Opened for staff it takes the same file path with role staff on each row, so a staff row lands active with no grade and no power until an admin grants some, the same as a staff-link join. Undo removes an untouched staff row the way it removes a student row.
- A column named hours is mapped like the others, and a file with one line per signup (the address repeating) is read as one person whose hours add up. Past hours are credited by `roster_import_hours`, one add_hours batch that the existing undo voids. The reason names the file and carries a short print of its contents, and a person who already holds an unvoided entry with that reason is skipped, so running the same file twice credits once. A past date is honored at the school's noon.
- Period and group columns are recognised so they are never mistaken for a name or a grade, and are not stored by this importer until the groups lane lands.
- A missing grade is asked once per file, as one control that fills every blank row, never per student.
- Rules map every column they can. Only the columns still unnamed go to Jev, as a heading plus the shape of three cells (letters as a, digits as 9), never the cells, since they hold minors' names and addresses. A label under 0.7 probability, a missing key or any failure leaves the column skipped and nothing is shown. A label is applied only to a column the person has not touched. The preview screen confirms everything either way.

## Consequences

- Undo after an import with hours voids the hours first; a new student who received hours stays on the roster (it already did for any row something points at) and the result says how many stayed.
- Calling Jev directly here is temporary: when the Jev door with its daily cap (0066) lands, `label-columns.ts` moves onto it.
