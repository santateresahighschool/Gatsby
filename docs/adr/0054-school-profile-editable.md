# 0054 Admins edit the school name and time zone in Settings

Status: accepted, 2026-12-18.

## Decision

A school started from `/start` (ADR 0041) can be renamed and moved to another time zone by its admins from a School section in Settings, so a typo at sign-up or a wrong guessed zone is not stuck forever. The write is `public.update_school_profile(p_name, p_timezone)` in migration `20270107120000_update_school_profile.sql`, a definer RPC that only an admin may call (`not_an_admin`), that cleans and checks the name exactly like `create_school` (`bad_name`, 1 to 80 characters after collapsing whitespace) and checks the zone against `pg_timezone_names` (`bad_timezone`). It returns the old name and zone, so Undo is the same call with the old values. Shifts are stored as instants and terms are read through the school's zone, so a zone change on a school that already has shifts moves every one of them to the new zone's wall clock; that is the point when the first zone was wrong, and Undo puts it back when it was not.

The staff and student email domains show in the same section but read-only. They decide who may join, so they stay operator-only under the domain lock of ADR 0039.

The "Unused this term" list in Settings waits for the first shift of the term, because a brand-new school has used nothing yet and calling every feature unused on day one is noise.
