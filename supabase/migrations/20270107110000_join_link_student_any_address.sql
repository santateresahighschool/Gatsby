-- A student link is the confirmation a roster row would give, so it accepts any address except a personal
-- mailbox, and a school that starts with no student domains (create_school) can still enrol its students.
-- It also turns the powerless staff row that sign-in made for a student on the staff domain into an
-- active student with the chosen grade. Replaces join_with_link from the join-links migration; where that
-- function does not exist yet this does nothing, and it applies the day join links land.
-- Raises not_signed_in, link_invalid, domain_not_allowed, bad_grade, account_disabled or email_already_claimed.
do $migration$
begin
  if to_regprocedure('public.join_with_link(text,integer)') is null then return; end if;
  execute $fn$
create or replace function public.join_with_link(p_token text, p_grade integer default null) returns public.people
language plpgsql security definer set search_path = '' as $body$
declare
  v_uid uuid := auth.uid();
  v_email text := lower(auth.jwt() ->> 'email');
  v_domain text := split_part(lower(auth.jwt() ->> 'email'), '@', 2);
  v_link public.join_links;
  v_school public.schools;
  v_person public.people;
begin
  if v_uid is null then raise exception 'not_signed_in'; end if;
  select * into v_link from public.join_links where token = p_token and revoked_at is null;
  if not found then raise exception 'link_invalid'; end if;
  select * into v_school from public.schools where id = v_link.school_id;

  -- Already a member: nothing to confirm except what a student link now confirms: a pending student, or the
  -- staff row sign-in made for a student on the staff domain (no admin flag, no grant, so no power yet).
  select p.* into v_person from public.memberships m join public.people p on p.id = m.person_id
   where m.auth_user_id = v_uid and m.school_id = v_school.id;
  if found then
    if v_person.status = 'disabled' then raise exception 'account_disabled'; end if;
    if v_link.kind = 'student' and not public.is_webmail_domain(v_domain) and (
         (v_person.status = 'pending' and v_person.role = 'student')
         or (v_person.role = 'staff' and not v_person.is_admin
             and not exists (select 1 from public.access_grants g where g.person_id = v_person.id and g.revoked_at is null))) then
      if v_person.grade is null and (p_grade is null or p_grade not between 9 and 12) then raise exception 'bad_grade'; end if;
      update public.people set role = 'student', status = 'active', grade = coalesce(grade, p_grade) where id = v_person.id;
    end if;
    return public.switch_school(v_school.id);
  end if;

  if v_link.kind = 'student' then
    if v_domain = '' or public.is_webmail_domain(v_domain) then raise exception 'domain_not_allowed'; end if;
  elsif not (v_domain = any (v_school.staff_domains)) then
    raise exception 'domain_not_allowed';
  end if;
  if v_link.kind = 'student' and (p_grade is null or p_grade not between 9 and 12) then raise exception 'bad_grade'; end if;

  -- A roster row with this email that no login holds is claimed; one another login holds is not ours.
  select * into v_person from public.people where school_id = v_school.id and email = v_email;
  if found then
    if v_person.status = 'disabled' then raise exception 'account_disabled'; end if;
    if v_person.auth_user_id is not null then raise exception 'email_already_claimed'; end if;
    update public.people set auth_user_id = null where auth_user_id = v_uid;
    update public.people set auth_user_id = v_uid, grade = coalesce(grade, case when role = 'student' then p_grade end)
     where id = v_person.id returning * into v_person;
    return v_person;
  end if;

  -- Joining a further school moves the login's link onto the new row; the old membership stays.
  update public.people set auth_user_id = null where auth_user_id = v_uid;
  insert into public.people (school_id, auth_user_id, email, full_name, role, status, grade)
  values (v_school.id, v_uid, v_email, coalesce(auth.jwt() -> 'user_metadata' ->> 'full_name', v_email),
          case v_link.kind when 'student' then 'student' else 'staff' end,
          case v_link.kind when 'student' then 'active' else 'pending' end,
          case v_link.kind when 'student' then p_grade end)
  returning * into v_person;
  return v_person;
end $body$
  $fn$;
  revoke all on function public.join_with_link(text, integer) from public, anon, authenticated;
  grant execute on function public.join_with_link(text, integer) to authenticated;
end $migration$;
