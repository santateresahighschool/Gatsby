-- Membership and the active school (ADR 0039). One login may belong to several schools: each membership
-- is a (login, school, person) row, and the person row that holds people.auth_user_id is the login's
-- active school. Every existing `where auth_user_id = auth.uid()` lookup therefore keeps answering
-- "who am I here" with exactly one row, and switching school moves that link server-side in one
-- transaction. A domain shared by several schools only filters who may join; the person picks a school,
-- and a pick that no roster row confirms waits as pending until an admin approves it.

-- ============================================================================ memberships

create table if not exists public.memberships (
  auth_user_id uuid not null references auth.users (id) on delete cascade,
  school_id uuid not null references public.schools (id) on delete cascade,
  person_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (auth_user_id, school_id),
  unique (person_id),
  foreign key (person_id, school_id) references public.people (id, school_id) on delete cascade
);
create index if not exists memberships_school on public.memberships (school_id);

alter table public.memberships enable row level security;
revoke all on public.memberships from anon, authenticated;
grant select on public.memberships to authenticated;
grant all on public.memberships to service_role;
drop policy if exists memberships_read on public.memberships;
create policy memberships_read on public.memberships for select to authenticated
  using (auth_user_id = (select auth.uid()));

-- Every login that ever held a person row is a member of that row's school.
insert into public.memberships (auth_user_id, school_id, person_id)
select p.auth_user_id, p.school_id, p.id from public.people p where p.auth_user_id is not null
on conflict do nothing;

-- Whatever links a login to a person row (claim, seed, an operator) also records the membership.
create or replace function public.people_record_membership() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.auth_user_id is not null then
    insert into public.memberships (auth_user_id, school_id, person_id)
    values (new.auth_user_id, new.school_id, new.id)
    on conflict do nothing;
  end if;
  return new;
end $$;
drop trigger if exists people_record_membership on public.people;
create trigger people_record_membership after insert or update of auth_user_id on public.people
  for each row execute function public.people_record_membership();

-- ============================================================================ who is asking

-- The active school, and only while that membership is active: a pending or disabled row reads nothing.
create or replace function public.current_school_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select school_id from public.people where auth_user_id = auth.uid() and status = 'active'
$$;

-- Moves the login's link onto its membership in p_school_id. Raises not_a_member or account_disabled.
create or replace function public.switch_school(p_school_id uuid) returns public.people
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_target uuid;
  v_person public.people;
begin
  if v_uid is null then raise exception 'not_signed_in'; end if;
  select person_id into v_target from public.memberships where auth_user_id = v_uid and school_id = p_school_id;
  if not found then raise exception 'not_a_member'; end if;
  select * into v_person from public.people where id = v_target;
  if v_person.status = 'disabled' then raise exception 'account_disabled'; end if;
  if v_person.auth_user_id = v_uid then return v_person; end if;
  update public.people set auth_user_id = null where auth_user_id = v_uid;
  update public.people set auth_user_id = v_uid where id = v_target returning * into v_person;
  return v_person;
end $$;

-- The schools a login may open: its memberships, plus the other schools its email domain may join.
-- `active` marks the one it is in now.
create or replace function public.school_choices() returns table (id uuid, slug text, name text, active boolean)
language sql stable security definer set search_path = '' as $$
  with me as (select auth.uid() as uid, split_part(lower(auth.jwt() ->> 'email'), '@', 2) as domain)
  select s.id, s.slug, s.name, p.auth_user_id is not null
    from me join public.memberships m on m.auth_user_id = me.uid
    join public.schools s on s.id = m.school_id
    join public.people p on p.id = m.person_id
   where p.status <> 'disabled'
  union
  select s.id, s.slug, s.name, false
    from me join public.schools s on me.domain <> '' and (me.domain = any (s.student_domains) or me.domain = any (s.staff_domains))
   where me.uid is not null
     and not exists (select 1 from public.memberships m where m.auth_user_id = me.uid and m.school_id = s.id)
  order by 3
$$;

-- ============================================================================ claim

-- Order: the login's active row; else link every unclaimed roster row with this email as a membership and
-- open the picked or only one; else the email domain. One matching school keeps the pilot's behavior
-- (students join active, staff join powerless). Several matching schools mean the person picks one
-- (pick_school), and that join is pending until an admin approves it, since no roster row confirmed it.
drop function if exists public.claim_person();
create or replace function public.claim_person(p_school_id uuid default null) returns public.people
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_email text := lower(auth.jwt() ->> 'email');
  v_name text;
  v_domain text;
  v_person public.people;
  v_schools uuid[];
  v_school public.schools;
  v_alt uuid;
  v_n integer;
begin
  if v_uid is null then raise exception 'not_signed_in'; end if;
  v_name := coalesce(auth.jwt() -> 'user_metadata' ->> 'full_name', v_email);

  -- Roster rows added for this email since the last sign-in become memberships now.
  insert into public.memberships (auth_user_id, school_id, person_id)
  select v_uid, p.school_id, p.id from public.people p
   where p.email = v_email and p.status <> 'disabled' and p.auth_user_id is null
     and not exists (select 1 from public.memberships m where m.person_id = p.id)
  on conflict do nothing;

  select * into v_person from public.people where auth_user_id = v_uid;
  if found and (p_school_id is null or v_person.school_id = p_school_id) then
    -- A school that turned this login off must not lock it out of the others it still belongs to.
    if v_person.status = 'disabled' and p_school_id is null then
      select m.school_id into v_alt from public.memberships m join public.people p on p.id = m.person_id
       where m.auth_user_id = v_uid and p.status = 'active' order by m.created_at limit 1;
      if found then return public.switch_school(v_alt); end if;
    end if;
    return v_person;
  end if;

  if p_school_id is not null
     and exists (select 1 from public.memberships where auth_user_id = v_uid and school_id = p_school_id) then
    return public.switch_school(p_school_id);
  end if;
  if p_school_id is null then
    select array_agg(m.school_id order by m.created_at), count(*) into v_schools, v_n
      from public.memberships m join public.people p on p.id = m.person_id
     where m.auth_user_id = v_uid and p.status <> 'disabled';
    if v_n = 1 then return public.switch_school(v_schools[1]); end if;
    if v_n > 1 then raise exception 'pick_school'; end if;

    -- No usable membership: say why a roster row with this email cannot be used.
    if exists (select 1 from public.people where email = v_email) then
      if exists (select 1 from public.people where email = v_email and status <> 'disabled') then
        raise exception 'email_already_claimed';
      end if;
      raise exception 'account_disabled';
    end if;
  end if;

  v_domain := split_part(v_email, '@', 2);
  select array_agg(id order by created_at), count(*) into v_schools, v_n from public.schools
   where v_domain = any (student_domains) or v_domain = any (staff_domains);
  if v_n = 0 then raise exception 'domain_not_allowed'; end if;
  if v_n > 1 and p_school_id is null then raise exception 'pick_school'; end if;
  if p_school_id is not null and not p_school_id = any (v_schools) then raise exception 'domain_not_allowed'; end if;

  -- A roster row in the picked school that this login could not claim above is someone else's or turned off.
  select * into v_person from public.people where school_id = coalesce(p_school_id, v_schools[1]) and email = v_email;
  if found then
    if v_person.status = 'disabled' then raise exception 'account_disabled'; end if;
    raise exception 'email_already_claimed';
  end if;

  -- Joining a further school moves the login's link onto the new row; the old membership stays.
  update public.people set auth_user_id = null where auth_user_id = v_uid;
  select * into v_school from public.schools where id = coalesce(p_school_id, v_schools[1]);
  insert into public.people (school_id, auth_user_id, email, full_name, role, status)
  values (v_school.id, v_uid, v_email, v_name,
          case when v_domain = any (v_school.staff_domains) then 'staff' else 'student' end,
          case when v_n > 1 then 'pending' else 'active' end)
  returning * into v_person;
  return v_person;
end $$;

-- ============================================================================ sign-in precheck

-- Same contract as before; a roster email counts when any of its rows is usable, in any school.
create or replace function public.sign_in_check(p_email text, p_ip_hash text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(trim(trailing '.' from trim(coalesce(p_email, ''))));
  v_domain text;
  v_count integer;
  v_oldest timestamptz;
begin
  delete from public.sign_in_attempts where at < now() - interval '1 day';

  select count(*), min(at) into v_count, v_oldest from public.sign_in_attempts
   where ip_hash = p_ip_hash and kind = 'check' and at > now() - interval '1 hour';
  if v_count >= 200 then
    return jsonb_build_object('status', 'throttled', 'retry_at', v_oldest + interval '1 hour');
  end if;
  insert into public.sign_in_attempts (email, ip_hash, kind) values (v_email, p_ip_hash, 'check');

  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s.]+$' then
    return jsonb_build_object('status', 'domain_not_allowed');
  end if;

  v_domain := split_part(v_email, '@', 2);
  if not exists (select 1 from public.people where email = v_email and status <> 'disabled') then
    if exists (select 1 from public.people where email = v_email) then
      return jsonb_build_object('status', 'disabled');
    end if;
    if not exists (select 1 from public.schools
                    where v_domain = any (student_domains) or v_domain = any (staff_domains)) then
      return jsonb_build_object('status', 'domain_not_allowed');
    end if;
  end if;

  select count(*), min(at) into v_count, v_oldest from public.sign_in_attempts
   where email = v_email and kind = 'send' and at > now() - interval '1 hour';
  if v_count >= 5 then
    return jsonb_build_object('status', 'throttled', 'retry_at', v_oldest + interval '1 hour');
  end if;
  insert into public.sign_in_attempts (email, ip_hash, kind) values (v_email, p_ip_hash, 'send');
  return jsonb_build_object('status', 'ok');
end $$;

-- Every school domain, student ones first, for the sign-in form's typo fixer. Domains only, never schools.
create or replace function public.sign_in_domains() returns table (domain text, kind text)
language sql stable security definer set search_path = '' as $$
  select d, min(k) from (
    select unnest(student_domains) as d, 'student' as k from public.schools
    union all
    select unnest(staff_domains), 'staff' from public.schools
  ) x group by d order by min(k) desc, d
$$;

-- ============================================================================ front page

-- One school's published shifts in the next 14 days with room left. Nothing about people.
drop function if exists public.front_page_shifts();
create or replace function public.front_page_shifts(p_slug text default 'sths') returns table (
  id uuid, title text, starts_at timestamptz, open_spots integer
)
language sql stable security definer set search_path = '' as $$
  select s.id, e.title, s.starts_at, s.capacity - s.confirmed_count
    from public.schools sc
    join public.shifts s on s.school_id = sc.id
    join public.events e on e.id = s.event_id and e.school_id = s.school_id
   where sc.slug = p_slug
     and e.archived_at is null and e.audience = 'students'
     and s.starts_at >= now() and s.starts_at < now() + interval '14 days'
     and (s.publish_at is null or s.publish_at <= now())
     and s.capacity > s.confirmed_count
   order by s.starts_at
   limit 6
$$;

-- ============================================================================ domain lock

-- Domains decide who may join a school, so only an operator (service role or a direct database session)
-- changes them, never a school admin, even through a definer function called from the app.
revoke update (student_domains, staff_domains) on public.schools from anon, authenticated;

create or replace function public.schools_lock_domains() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.student_domains is distinct from old.student_domains or new.staff_domains is distinct from old.staff_domains)
     and (current_user in ('anon', 'authenticated')
          or coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') in ('anon', 'authenticated')
          or auth.uid() is not null) then
    raise exception 'domains_locked';
  end if;
  return new;
end $$;
drop trigger if exists schools_lock_domains on public.schools;
create trigger schools_lock_domains before update of student_domains, staff_domains on public.schools
  for each row execute function public.schools_lock_domains();

-- A webmail domain would let anyone on Earth join, so it can never be a school's domain.
create or replace function public.is_webmail_domain(p_domain text) returns boolean
language sql immutable set search_path = '' as $$
  select lower(p_domain) = any (array['gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'live.com',
    'msn.com', 'yahoo.com', 'ymail.com', 'icloud.com', 'me.com', 'mac.com', 'aol.com', 'proton.me',
    'protonmail.com', 'pm.me', 'gmx.com', 'mail.com', 'zoho.com', 'yandex.com', 'qq.com', '163.com'])
$$;

create or replace function public.has_webmail_domain(p_domains text[]) returns boolean
language sql immutable set search_path = '' as $$
  select exists (select 1 from unnest(p_domains) d where public.is_webmail_domain(d))
$$;

alter table public.schools drop constraint if exists schools_no_webmail_domains;
alter table public.schools add constraint schools_no_webmail_domains
  check (not public.has_webmail_domain(student_domains) and not public.has_webmail_domain(staff_domains));

-- ============================================================================ import undo

-- Same as before, except an imported person that a login holds as a non-active membership keeps its row:
-- deleting it would cascade the membership away.
create or replace function public.undo_import(p_run uuid, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  r public.import_runs;
  v_actor uuid := public.current_person_id();
  v_bl jsonb;
  v_res jsonb := '{}';
  v_n integer;
  x record;
begin
  if length(trim(coalesce(p_reason, ''))) = 0 then raise exception 'reason_required'; end if;
  select * into r from public.import_runs where id = p_run for update;
  if not found or r.kind <> 'sug' then raise exception 'run_not_found'; end if;
  if not public._import_allowed(r.school_id) then raise exception 'not_an_admin'; end if;
  if r.status not in ('applied', 'locked') then raise exception 'run_not_applied'; end if;

  if r.status = 'applied' then
    v_bl := public._import_blockers(r.id);
    if v_bl <> '{}'::jsonb then raise exception 'undo_blocked' using detail = v_bl::text; end if;

    perform set_config('gatsby.ledger_delete', r.id::text, true);
    delete from public.hours_entries where import_run_id = r.id;
    get diagnostics v_n = row_count; v_res := v_res || jsonb_build_object('entries', v_n);
    perform set_config('gatsby.ledger_delete', '', true);

    delete from public.outbound_messages where signup_id in (select id from public.signups where import_run_id = r.id);
    delete from public.signups where import_run_id = r.id;
    get diagnostics v_n = row_count; v_res := v_res || jsonb_build_object('signups', v_n);
    delete from public.shifts where import_run_id = r.id;
    get diagnostics v_n = row_count; v_res := v_res || jsonb_build_object('shifts', v_n);
    delete from public.events where import_run_id = r.id;
    get diagnostics v_n = row_count; v_res := v_res || jsonb_build_object('events', v_n);

    -- people the run made and nobody holds as a login or a membership go; the rest keep their row and lose the tag
    v_n := 0;
    for x in select id, auth_user_id from public.people where import_run_id = r.id loop
      -- a login's membership (ADR 0039) holds the row even while another school is its active one
      if x.auth_user_id is null and not exists (select 1 from public.memberships where person_id = x.id) then
        begin
          delete from public.people where id = x.id;
          v_n := v_n + 1;
          continue;
        exception when foreign_key_violation then
          null;
        end;
      end if;
      update public.people set import_run_id = null, import_key = null where id = x.id;
    end loop;
    v_res := v_res || jsonb_build_object('people', v_n);
  else
    update public.hours_entries
       set voided_at = now(), voided_by = v_actor, void_reason = 'import undone: ' || trim(p_reason)
     where import_run_id = r.id and voided_at is null;
    get diagnostics v_n = row_count; v_res := v_res || jsonb_build_object('entries_voided', v_n);
    v_n := 0;
    for x in select g.id from public.signups g join public.shifts s on s.id = g.shift_id
              where g.import_run_id = r.id and g.state = 'active' and s.starts_at > now() order by g.id loop
      perform public._remove_signup(x.id, 'import undone: ' || trim(p_reason), v_actor);
      v_n := v_n + 1;
    end loop;
    v_res := v_res || jsonb_build_object('future_signups_removed', v_n);
  end if;

  update public.import_runs set status = 'undone', undone_at = now(), undo_reason = trim(p_reason),
         report = coalesce(report, '{}') || jsonb_build_object('undo', v_res)
   where id = r.id;
  return v_res;
end $$;

-- ============================================================================ API

revoke all on function public.switch_school(uuid), public.school_choices(), public.claim_person(uuid),
  public.sign_in_check(text, text), public.sign_in_domains(), public.front_page_shifts(text),
  public.people_record_membership(), public.schools_lock_domains()
  from public, anon, authenticated;
-- The webmail check runs as whoever updates schools, so it stays callable.
grant execute on function public.is_webmail_domain(text), public.has_webmail_domain(text[]) to anon, authenticated;
grant execute on function public.switch_school(uuid), public.school_choices(), public.claim_person(uuid)
  to authenticated;
grant execute on function public.sign_in_check(text, text), public.sign_in_domains(), public.front_page_shifts(text)
  to anon, authenticated;
