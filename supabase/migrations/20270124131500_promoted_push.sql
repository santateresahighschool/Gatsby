-- A waitlisted student who is promoted gets one push, "You got a spot". The hourly sender already claims each
-- reminder in reminder_sends (primary key = exactly once), so the promotion push is a third kind in the same
-- table: no new table, and the claim row is the sent marker. Widening a check constraint only.

alter table public.reminder_sends drop constraint reminder_sends_kind_check;
alter table public.reminder_sends add constraint reminder_sends_kind_check check (kind in ('24h', '2h', 'promoted'));
