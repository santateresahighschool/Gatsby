-- The leaderboard hands phones a display label, never a full name, and a student can hide from it.
-- Additive: one column, one function, and leaderboard() keeps its signature and columns (full_name now carries the label).

alter table public.people add column if not exists hide_on_board boolean not null default false;

-- A student hides or shows their own row. The row stays in the ranks; other students just see "Someone".
create or replace function public.set_my_board_hidden(p_hidden boolean)
returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  update public.people set hide_on_board = coalesce(p_hidden, false)
   where auth_user_id = auth.uid() and role = 'student' and status = 'active';
  if not found then raise exception 'not_a_student'; end if;
  return coalesce(p_hidden, false);
end $$;
revoke all on function public.set_my_board_hidden(boolean) from public, anon, authenticated;
grant execute on function public.set_my_board_hidden(boolean) to authenticated;

-- Label is "First L." from the first and last words of the name. When two shown students would read the same, the
-- last-name part grows to two letters, then three ("Ava Mo." and "Ava Ma."). Hidden students, and anyone whose name is
-- still an email address, read "Someone" and still count in the ranks. Your own row keeps your own label.
create or replace function public.leaderboard(p_grade smallint default null)
returns table (person_id uuid, full_name text, grade smallint, hours numeric, rank bigint)
language sql stable security definer set search_path = '' as $$
  with me as (select id from public.people where auth_user_id = auth.uid() and status = 'active'),
  seen as (
    select ph.person_id, ph.grade, ph.hours, ph.full_name as name,
           (p.hide_on_board and p.id <> (select id from me)) or ph.full_name like '%@%' as masked,
           split_part(btrim(ph.full_name), ' ', 1) as first,
           case when btrim(ph.full_name) ~ '\s' then regexp_replace(btrim(ph.full_name), '^.*\s+', '') end as last
      from public.person_hours ph
      join public.people p on p.id = ph.person_id and p.status = 'active'
     where ph.school_id = public.current_school_id() and (p_grade is null or ph.grade = p_grade)
       and exists (select 1 from me)
  ), sized as (
    select s.*,
           case when count(*) filter (where not masked) over (partition by lower(first), lower(left(last, 1))) = 1 then 1
                when count(*) filter (where not masked) over (partition by lower(first), lower(left(last, 2))) = 1 then 2
                else 3 end as n
      from seen s
  )
  select person_id,
         case when masked then 'Someone' when last is null then first else first || ' ' || left(last, n) || '.' end,
         grade, hours, rank() over (order by hours desc)
    from sized
   order by hours desc, name
$$;
