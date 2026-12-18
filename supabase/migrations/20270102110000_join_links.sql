-- Join links and the staff approval queue (the self-serve ADR). Each school has two live links, one for students
-- and one for staff, that name the school. A student who opens theirs with an allowed address joins active in
-- one tap, because the link is the confirmation a roster row would give. Someone who opens the staff link
-- waits as a pending staff row (no power) until an admin approves or declines them.

-- ============================================================================ join_links

create table if not exists public.join_links (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools (id) on delete cascade,
  kind text not null check (kind in ('student', 'staff')),
  token text not null unique default translate(encode(extensions.gen_random_bytes(18), 'base64'), '+/', '-_'),
  created_by uuid references public.people (id) on delete set null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
-- One live link per school and kind; a rotation revokes the old row and adds a new one.
create unique index if not exists join_links_one_live on public.join_links (school_id, kind) where revoked_at is null;

alter table public.join_links enable row level security;
revoke all on public.join_links from anon, authenticated;
grant select on public.join_links to authenticated;
grant all on public.join_links to service_role;
drop policy if exists join_links_read on public.join_links;
create policy join_links_read on public.join_links for select to authenticated
  using ((select public.is_teacher()) and school_id = (select public.current_school_id()));

-- Every school has both links from the day it exists, so the console never shows an empty invite.
insert into public.join_links (school_id, kind)
select s.id, k.kind from public.schools s cross join (values ('student'), ('staff')) k (kind)
 where not exists (select 1 from public.join_links j where j.school_id = s.id and j.kind = k.kind and j.revoked_at is null);

create or replace function public.schools_seed_join_links() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.join_links (school_id, kind) values (new.id, 'student'), (new.id, 'staff');
  return new;
end $$;
drop trigger if exists schools_seed_join_links on public.schools;
create trigger schools_seed_join_links after insert on public.schools
  for each row execute function public.schools_seed_join_links();

-- ============================================================================ admins: rotate

-- Revokes the school's live link of this kind and issues a new one. Returns the new token.
-- Raises not_a_teacher or bad_kind.
create or replace function public.join_link_rotate(p_kind text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_school uuid; v_token text;
begin
  if not (select public.is_teacher()) then raise exception 'not_a_teacher'; end if;
  if p_kind is null or p_kind not in ('student', 'staff') then raise exception 'bad_kind'; end if;
  v_school := public.current_school_id();
  perform 1 from public.schools where id = v_school for update;
  update public.join_links set revoked_at = now()
   where school_id = v_school and kind = p_kind and revoked_at is null;
  insert into public.join_links (school_id, kind, created_by)
  values (v_school, p_kind, public.current_person_id())
  returning token into v_token;
  return v_token;
end $$;

-- ============================================================================ anyone: read a link

-- What the join page shows before sign-in: the school's name and which link it is. `member` is true only for a
-- signed-in login that already belongs to that school, so the page can skip the grade pick. Raises link_invalid.
create or replace function public.join_link_info(p_token text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_link public.join_links; v_name text;
begin
  select * into v_link from public.join_links where token = p_token and revoked_at is null;
  if not found then raise exception 'link_invalid'; end if;
  select name into v_name from public.schools where id = v_link.school_id;
  return jsonb_build_object(
    'name', v_name,
    'kind', v_link.kind,
    'member', exists (select 1 from public.memberships m
                       where m.auth_user_id = auth.uid() and m.school_id = v_link.school_id));
end $$;

-- ============================================================================ signed in: join

-- Joins the link's school as the caller and makes it their active school. A student link needs the caller's
-- email domain in the school's student domains and a grade from 9 to 12, and the row is active. A staff link
-- needs a staff domain, and the row is staff with no power, pending until an admin approves. A roster row for the
-- same email is linked rather than duplicated, and a login already in the school just switches to it.
-- Raises not_signed_in, link_invalid, domain_not_allowed, bad_grade, account_disabled or email_already_claimed.
create or replace function public.join_with_link(p_token text, p_grade integer default null) returns public.people
language plpgsql security definer set search_path = '' as $$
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

  -- Already a member: nothing to confirm except a pending student whose link now confirms them.
  select p.* into v_person from public.memberships m join public.people p on p.id = m.person_id
   where m.auth_user_id = v_uid and m.school_id = v_school.id;
  if found then
    if v_person.status = 'disabled' then raise exception 'account_disabled'; end if;
    if v_person.status = 'pending' and v_link.kind = 'student' and v_person.role = 'student'
       and v_domain = any (v_school.student_domains) then
      if v_person.grade is null and (p_grade is null or p_grade not between 9 and 12) then raise exception 'bad_grade'; end if;
      update public.people set status = 'active', grade = coalesce(grade, p_grade) where id = v_person.id;
    end if;
    return public.switch_school(v_school.id);
  end if;

  if not (v_domain = any (case when v_link.kind = 'student' then v_school.student_domains else v_school.staff_domains end)) then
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
end $$;

-- ============================================================================ admins: the queue

-- Pending to active. Raises not_a_teacher, person_not_found or not_pending.
create or replace function public.approve_member(p_person_id uuid) returns public.people
language plpgsql security definer set search_path = '' as $$
declare v_person public.people;
begin
  if not (select public.is_teacher()) then raise exception 'not_a_teacher'; end if;
  select * into v_person from public.people where id = p_person_id and school_id = public.current_school_id();
  if not found then raise exception 'person_not_found'; end if;
  if v_person.status <> 'pending' then raise exception 'not_pending'; end if;
  update public.people set status = 'active' where id = v_person.id returning * into v_person;
  return v_person;
end $$;

-- Pending to disabled, the row kept. Raises not_a_teacher, person_not_found or not_pending.
create or replace function public.decline_member(p_person_id uuid) returns public.people
language plpgsql security definer set search_path = '' as $$
declare v_person public.people;
begin
  if not (select public.is_teacher()) then raise exception 'not_a_teacher'; end if;
  select * into v_person from public.people where id = p_person_id and school_id = public.current_school_id();
  if not found then raise exception 'person_not_found'; end if;
  if v_person.status <> 'pending' then raise exception 'not_pending'; end if;
  update public.people set status = 'disabled' where id = v_person.id returning * into v_person;
  return v_person;
end $$;

-- The inverse of approve and decline: back to the queue. Never an admin, never the caller.
-- Raises not_a_teacher, person_not_found or not_requeueable.
create or replace function public.requeue_member(p_person_id uuid) returns public.people
language plpgsql security definer set search_path = '' as $$
declare v_person public.people;
begin
  if not (select public.is_teacher()) then raise exception 'not_a_teacher'; end if;
  select * into v_person from public.people where id = p_person_id and school_id = public.current_school_id();
  if not found then raise exception 'person_not_found'; end if;
  if v_person.is_admin or v_person.id = public.current_person_id() or v_person.status = 'pending' then
    raise exception 'not_requeueable';
  end if;
  update public.people set status = 'pending' where id = v_person.id returning * into v_person;
  return v_person;
end $$;

-- ============================================================================ API

revoke all on function public.schools_seed_join_links(), public.join_link_rotate(text), public.join_link_info(text),
  public.join_with_link(text, integer), public.approve_member(uuid), public.decline_member(uuid),
  public.requeue_member(uuid) from public, anon, authenticated;
grant execute on function public.join_link_info(text) to anon, authenticated;
grant execute on function public.join_link_rotate(text), public.join_with_link(text, integer),
  public.approve_member(uuid), public.decline_member(uuid), public.requeue_member(uuid) to authenticated;
