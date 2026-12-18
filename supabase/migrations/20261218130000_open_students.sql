-- Anyone signing in with a student-domain email who is not on the roster becomes an active student.
-- Staff-domain unknowns stay pending teachers and other domains stay refused. A self-made student has
-- no grade yet, so a student row may now carry a null grade (teachers still never have one).
alter table public.people drop constraint people_check;
alter table public.people add constraint people_check check (role = 'student' or grade is null);

create or replace function public.claim_person() returns public.people
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_email text := lower(auth.jwt() ->> 'email');
  v_domain text;
  v_school public.schools;
  v_person public.people;
begin
  if v_uid is null then raise exception 'not_signed_in'; end if;

  select * into v_person from public.people where auth_user_id = v_uid;
  if found then return v_person; end if;

  select * into v_person from public.people
   where email = v_email order by created_at limit 1;
  if found then
    if v_person.status = 'disabled' then raise exception 'account_disabled'; end if;
    if v_person.auth_user_id is not null then raise exception 'email_already_claimed'; end if;
    update public.people set auth_user_id = v_uid where id = v_person.id returning * into v_person;
    return v_person;
  end if;

  v_domain := split_part(v_email, '@', 2);
  select * into v_school from public.schools
   where v_domain = any (student_domains) or v_domain = any (staff_domains) limit 1;
  if not found then raise exception 'domain_not_allowed'; end if;

  if v_domain = any (v_school.staff_domains) then
    insert into public.people (school_id, auth_user_id, email, full_name, role, status)
    values (v_school.id, v_uid, v_email,
            coalesce(auth.jwt() -> 'user_metadata' ->> 'full_name', v_email), 'teacher', 'pending')
    returning * into v_person;
    return v_person;
  end if;

  insert into public.people (school_id, auth_user_id, email, full_name, role, status)
  values (v_school.id, v_uid, v_email,
          coalesce(auth.jwt() -> 'user_metadata' ->> 'full_name', v_email), 'student', 'active')
  returning * into v_person;
  return v_person;
end $$;
