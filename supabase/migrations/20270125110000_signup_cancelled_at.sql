-- When a signup was cancelled. Until now a cancel only flipped state, so the roster could not say when or whether it was late.
-- Additive: one nullable column, a trigger that stamps it on every path that cancels (the student's own cancel, an answered
-- "no" on an assignment), and a backfill from updated_at, the last time the row changed, which for a cancelled row is the cancel.
alter table public.signups add column if not exists cancelled_at timestamptz;

create or replace function public.signups_stamp_cancelled() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.state = 'cancelled' and old.state is distinct from 'cancelled' then
    new.cancelled_at := now();
  elsif new.state <> 'cancelled' then
    new.cancelled_at := null;
  end if;
  return new;
end $$;
drop trigger if exists signups_stamp_cancelled on public.signups;
create trigger signups_stamp_cancelled before update of state on public.signups
  for each row execute function public.signups_stamp_cancelled();

update public.signups set cancelled_at = updated_at where state = 'cancelled' and cancelled_at is null;
