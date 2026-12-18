-- Self-serve schools (ADR 0041): anyone signed in with a non-webmail address starts a school and becomes its
-- first admin. The creator ticks that a teacher or administrator at the school approves using Gatsby, and the
-- tick is stored on the school row with the terms version and the time. A login may create at most three.

alter table public.schools
  add column if not exists created_by uuid references auth.users (id) on delete set null,
  add column if not exists terms_version text,
  add column if not exists attested_at timestamptz;
create index if not exists schools_created_by on public.schools (created_by) where created_by is not null;

-- Codes: not_signed_in, webmail_domain, attest_required, bad_timezone, bad_name, too_many_schools.
-- The staff domain starts as the creator's own and is set on insert (the domain lock only blocks updates); a
-- shared district domain filters who may join and a roster row or an invite confirms them. Student domains
-- start empty: students come in by a join link or a roster, never by sharing the advisor's domain. The new person row takes
-- the login's link exactly as switch_school does, so the new school is the active one at once.
create or replace function public.create_school(p_name text, p_timezone text, p_attest boolean) returns public.people
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_email text := lower(auth.jwt() ->> 'email');
  v_domain text := split_part(lower(auth.jwt() ->> 'email'), '@', 2);
  v_name text := regexp_replace(trim(coalesce(p_name, '')), '\s+', ' ', 'g');
  v_base text;
  v_slug text;
  v_n integer := 1;
  v_school uuid;
  v_person public.people;
begin
  if v_uid is null then raise exception 'not_signed_in'; end if;
  if v_domain = '' or public.is_webmail_domain(v_domain) then raise exception 'webmail_domain'; end if;
  if p_attest is distinct from true then raise exception 'attest_required'; end if;
  if p_timezone is null or not exists (select 1 from pg_catalog.pg_timezone_names where name = p_timezone) then
    raise exception 'bad_timezone';
  end if;
  if v_name = '' or length(v_name) > 80 then raise exception 'bad_name'; end if;

  -- One login creating at once cannot slip past the cap.
  perform pg_advisory_xact_lock(hashtextextended('create_school:' || v_uid::text, 0));
  if (select count(*) from public.schools where created_by = v_uid) >= 3 then raise exception 'too_many_schools'; end if;

  v_base := left(trim(both '-' from regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g')), 40);
  if v_base = '' then v_base := 'school'; end if;
  v_slug := v_base;
  while exists (select 1 from public.schools where slug = v_slug) loop
    v_n := v_n + 1;
    v_slug := v_base || '-' || v_n;
  end loop;

  insert into public.schools (slug, name, timezone, student_domains, staff_domains, created_by, terms_version, attested_at)
  values (v_slug, v_name, p_timezone, '{}', array[v_domain], v_uid, '2026-12-18', now())
  returning id into v_school;

  update public.people set auth_user_id = null where auth_user_id = v_uid;
  insert into public.people (school_id, auth_user_id, email, full_name, role, is_admin, status)
  values (v_school, v_uid, v_email, coalesce(nullif(trim(auth.jwt() -> 'user_metadata' ->> 'full_name'), ''), v_email),
          'staff', true, 'active')
  returning * into v_person;
  return v_person;
end $$;

revoke all on function public.create_school(text, text, boolean) from public, anon, authenticated;
grant execute on function public.create_school(text, text, boolean) to authenticated;

-- Sign-in precheck, as membership left it except that an address on an unknown non-webmail domain may get a
-- code: it is how a new school's first admin signs in before any school holds their domain. A webmail address
-- still needs a roster row.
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
    if public.is_webmail_domain(v_domain) then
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

revoke all on function public.sign_in_check(text, text) from public, anon, authenticated;
grant execute on function public.sign_in_check(text, text) to anon, authenticated;
