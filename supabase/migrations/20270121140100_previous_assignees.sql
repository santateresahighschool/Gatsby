-- Run lane (onb3 ask D): "Same as last time". For a repeating event the crew is usually the same people, so the assign
-- dialog can offer them in one tap. Additive: one read function.

-- The people on the nearest earlier shift of the same event that had anyone asked or signed up: everyone asked who did not say No, plus everyone signed up.
create or replace function public.previous_assignees(p_shift_id uuid)
returns table (on_date text, person_id uuid)
language plpgsql stable security definer set search_path = '' as $$
declare s public.shifts; v_prev public.shifts;
begin
  select * into s from public.shifts where id = p_shift_id;
  if not found or not public._can_assign(s) then raise exception 'not_allowed'; end if;
  select ps.* into v_prev from public.shifts ps
   where ps.event_id = s.event_id and ps.id <> s.id and ps.starts_at < s.starts_at and ps.cancelled_at is null
     and (exists (select 1 from public.shift_assignments a where a.shift_id = ps.id and a.answer <> 'no')
          or exists (select 1 from public.signups g where g.shift_id = ps.id and g.state = 'active' and g.slot = 'confirmed'))
   order by ps.starts_at desc limit 1;
  if not found then return; end if;
  return query
    select to_char(v_prev.starts_at at time zone (select sc.timezone from public.schools sc where sc.id = s.school_id), 'YYYY-MM-DD'), x.pid
      from (select a.person_id as pid from public.shift_assignments a where a.shift_id = v_prev.id and a.answer <> 'no'
            union
            select g.person_id from public.signups g where g.shift_id = v_prev.id and g.state = 'active' and g.slot = 'confirmed') x
      join public.people p on p.id = x.pid and p.status = 'active' and p.school_id = s.school_id
      where not (p.role = 'student' and s.audience = 'staff');
end $$;

revoke all on function public.previous_assignees(uuid) from public, anon, authenticated;
grant execute on function public.previous_assignees(uuid) to authenticated;
