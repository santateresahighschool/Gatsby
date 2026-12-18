# 0021 Staff and scoped admin

Status: accepted, 2026-12-18.

## Context

Gatsby launched with two roles, teacher and student, and every console power sat behind one check, `is_teacher()`. Mr. Pham now runs students and staff hours from one console, and the school wants to hand a coach, a club advisor or a few student officers a slice of that power without making them admins of everything.

## Decision

Roles become staff and student. Admin is a flag on a staff person, not a role, and an admin can do everything. Everyone else gets power only through grants: one capability (plan, review, door, message, people, grades) over one scope (the whole school, students or staff, one group, one event) for one person, with an optional end date. Events carry an audience and an optional group so scopes have something to point at.

`is_teacher()` is kept and now means admin, so every existing RPC and policy that called it keeps working and fails closed for anyone who is not an admin; new code asks `can(capability, event)`, `can_person` or `my_events`. Plain staff, including anyone who signs in with a staff address that Gatsby has never seen, start with nothing. Students can only ever hold the door capability, and grades are school-wide only.

Access moves through `grant_access`, `revoke_access`, `restore_access` and `set_admin`, each writing an append-only `access_log` line. Granting the same terms twice leaves one live row, a new end date renews it, and restoring skips rows whose time already ran out. Expiry is computed on every check, so a nightly job only writes the log line. Disabling a person or archiving a group or event revokes the grants it touches, and the last active admin can never be removed or disabled. A door grant that ends mid-shift keeps working until that shift is over so a line is never stranded at a kiosk.

Officers become door grants. `people.is_officer` stays as a mirror for the roster screens and can go stale until the next grant or revoke, so nothing may read it as authority.

## Consequences

The migration and the admin seed must land together or nobody can open the console: after merging, apply the migration and run `scripts/seed-admins.mjs` with `GATSBY_ADMIN_EMAILS` set to the two launch admins. Rejected: keeping the teacher role and adding sub-roles, because every new slice of power would need a new role and a migration.
