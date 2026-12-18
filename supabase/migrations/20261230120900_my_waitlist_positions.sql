-- A student reads only their own signups (RLS), so their place in a waitlist needs a definer function.
-- Place counts every active waitlisted signup on the same shift up to and including theirs, by seq.
create or replace function public.my_waitlist_positions()
returns table (signup_id uuid, place integer)
language sql stable security definer set search_path = '' as $$
  select g.id,
         (select count(*)::integer from public.signups o
           where o.shift_id = g.shift_id and o.state = 'active' and o.slot = 'waitlist' and o.seq <= g.seq)
    from public.signups g
   where g.person_id = public.current_person_id() and g.state = 'active' and g.slot = 'waitlist'
$$;
revoke all on function public.my_waitlist_positions() from public, anon;
grant execute on function public.my_waitlist_positions() to authenticated;
