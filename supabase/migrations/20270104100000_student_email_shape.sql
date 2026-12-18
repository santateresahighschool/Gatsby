-- ADR 0047: the shape of a student address is school data, used only to catch typos at sign-in.
-- It never decides who may join (domains and the roster do that) and never derives a grade.

alter table public.schools add column if not exists student_email_shape text;

-- ESUHSD student addresses are last name, first-name letters, then the last four digits of the student ID
-- (all 96 students in the pilot Canvas roster and the one live self-signed student fit).
update public.schools set student_email_shape = '^[a-z]+[0-9]{4}$'
 where student_email_shape is null and 'students.esuhsd.org' = any (student_domains);

-- The sign-in form's typo fixer also learns each student domain's shape. Domains and shapes only, never schools.
drop function if exists public.sign_in_domains();
create or replace function public.sign_in_domains() returns table (domain text, kind text, shape text)
language sql stable security definer set search_path = '' as $$
  select d, min(k), max(s) filter (where k = 'student') from (
    select unnest(student_domains) as d, 'student' as k, student_email_shape as s from public.schools
    union all
    select unnest(staff_domains), 'staff', null from public.schools
  ) x group by d order by min(k) desc, d
$$;

revoke all on function public.sign_in_domains() from public, anon, authenticated;
grant execute on function public.sign_in_domains() to anon, authenticated;
