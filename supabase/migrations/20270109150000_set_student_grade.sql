-- A teacher corrects a student's grade from the student page. The caller must be a teacher of the student's own school,
-- and the grade must be one the school offers (schools.grades), so a typo cannot park a student outside every grade filter.
-- Its inverse is the same call with the old grade.

create or replace function public.set_student_grade(p_person_id uuid, p_grade smallint) returns smallint
language plpgsql security definer set search_path = '' as $$
declare v_t public.people; v_grades smallint[];
begin
  select * into v_t from public.people where auth_user_id = (select auth.uid());
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  select grades into v_grades from public.schools where id = v_t.school_id;
  if p_grade is null or not (p_grade = any (v_grades)) then raise exception 'grade_not_offered'; end if;
  update public.people set grade = p_grade
   where id = p_person_id and school_id = v_t.school_id and role = 'student';
  if not found then raise exception 'person_not_found'; end if;
  return p_grade;
end $$;

revoke all on function public.set_student_grade(uuid, smallint) from public, anon;
grant execute on function public.set_student_grade(uuid, smallint) to authenticated;
