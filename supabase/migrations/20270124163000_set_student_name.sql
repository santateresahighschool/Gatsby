-- A teacher renames a student from the student page, mostly to turn an email that was imported as a name into the real one.
-- The caller must be a teacher of the student's own school; the name is trimmed and must be 2 to 80 characters.
-- Its inverse is the same call with the old name.

create or replace function public.set_student_name(p_person_id uuid, p_name text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_t public.people; v_name text := btrim(coalesce(p_name, ''));
begin
  select * into v_t from public.people where auth_user_id = (select auth.uid());
  if not public.is_teacher() then raise exception 'not_a_teacher'; end if;
  if length(v_name) < 2 or length(v_name) > 80 then raise exception 'bad_name'; end if;
  update public.people set full_name = v_name
   where id = p_person_id and school_id = v_t.school_id and role = 'student';
  if not found then raise exception 'person_not_found'; end if;
  return v_name;
end $$;

revoke all on function public.set_student_name(uuid, text) from public, anon;
grant execute on function public.set_student_name(uuid, text) to authenticated;
