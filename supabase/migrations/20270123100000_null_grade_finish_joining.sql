-- A student who signs in with a school address that was never on the roster is enrolled with no grade. Two gaps follow.
-- 1. set_my_grade lets that student give their own grade once (only while it is empty, only one the school offers), which
--    the "Finish joining" dialog calls.
-- 2. The grade checks in sign_up and the kiosk scan read `not (grade = any (grades))`, which is null, not true, when the
--    grade is null, so a student with no grade slipped past a grade-limited shift. A missing grade now fails the check.
-- Additive: set_my_grade is new, and the two functions are re-created from their own current text with one expression swapped.

create or replace function public.set_my_grade(p_grade smallint) returns smallint
language plpgsql security definer set search_path = '' as $$
declare v_p public.people; v_grades smallint[];
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select * into v_p from public.people where auth_user_id = (select auth.uid());
  if not found or v_p.role <> 'student' or v_p.status <> 'active' then raise exception 'not_a_student'; end if;
  if v_p.grade is not null then return v_p.grade; end if;
  select grades into v_grades from public.schools where id = v_p.school_id;
  if p_grade is null or not (p_grade = any (v_grades)) then raise exception 'grade_not_offered'; end if;
  update public.people set grade = p_grade where id = v_p.id;
  return p_grade;
end $$;

revoke all on function public.set_my_grade(smallint) from public, anon;
grant execute on function public.set_my_grade(smallint) to authenticated;

do $$
declare
  f regprocedure; d text; n text;
  pairs text[][] := array[
    ['public.sign_up(uuid,uuid)', 'not (v_p.grade = any (s.grades))', 'not coalesce(v_p.grade = any (s.grades), false)'],
    ['public._scan_core(public.people,uuid,uuid,timestamptz,text,text,uuid,boolean,text[])', 'not (p_person.grade = any (s.grades))', 'not coalesce(p_person.grade = any (s.grades), false)']
  ];
begin
  for i in 1 .. array_length(pairs, 1) loop
    f := pairs[i][1]::regprocedure;
    d := pg_get_functiondef(f);
    if position(pairs[i][3] in d) > 0 then continue; end if;
    n := replace(d, pairs[i][2], pairs[i][3]);
    if n = d then raise exception 'grade check not found in %', f; end if;
    execute n;
  end loop;
end $$;
