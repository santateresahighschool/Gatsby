-- A student fixes their own grade (9 to 12) from the Account sheet, after joining with the wrong one.
-- Only the caller's own active student row changes. Raises not_signed_in, not_a_student or bad_grade.
create or replace function public.set_my_grade(p_grade integer) returns integer
language plpgsql security definer set search_path = '' as $$
declare v_p public.people;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select * into v_p from public.people where auth_user_id = auth.uid();
  if not found or v_p.role <> 'student' or v_p.status <> 'active' then raise exception 'not_a_student'; end if;
  if p_grade is null or p_grade not between 9 and 12 then raise exception 'bad_grade'; end if;
  update public.people set grade = p_grade where id = v_p.id;
  return p_grade;
end $$;

revoke all on function public.set_my_grade(integer) from public, anon, authenticated;
grant execute on function public.set_my_grade(integer) to authenticated;
