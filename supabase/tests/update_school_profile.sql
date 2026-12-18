-- Admins edit the school name and time zone with update_school_profile() (migration 20270107120000_update_school_profile, ADR 0054).
-- Self-asserting, always rolls back. Addresses end in .invalid.

\set ON_ERROR_STOP on
\set QUIET on
begin;
\o /dev/null

create temp table res (n serial primary key, name text not null, ok boolean not null);
create temp table fx (k text primary key, v uuid not null);
grant all on res, fx to public;
grant all on sequence res_n_seq to public;

create function pg_temp.ck(p_name text, p_ok boolean, p_detail text default null) returns void language plpgsql as $$
begin
  insert into res (name, ok) values (p_name, coalesce(p_ok, false));
  if not coalesce(p_ok, false) then raise warning 'FAIL: % %', p_name, coalesce('[' || p_detail || ']', ''); end if;
end $$;

create function pg_temp.f(p_key text) returns uuid language sql stable as $$ select v from fx where k = p_key $$;
create function pg_temp.put(p_key text, p_val uuid) returns void language sql as $$
  insert into fx (k, v) values (p_key, p_val) on conflict (k) do update set v = excluded.v
$$;

create function pg_temp.sub(p_sql text) returns text language plpgsql as $$
declare r record; s text := p_sql;
begin
  for r in select k, v from fx order by length(k) desc loop
    s := replace(s, '{' || r.k || '}', quote_literal(r.v::text) || '::uuid');
  end loop;
  return s;
end $$;

create function pg_temp.eq(p_name text, p_sql text, p_expected text) returns void language plpgsql as $$
declare r text;
begin
  execute pg_temp.sub(p_sql) into r;
  perform pg_temp.ck(p_name, r is not distinct from p_expected, 'got ' || coalesce(r, 'null') || ', want ' || coalesce(p_expected, 'null'));
exception when others then
  perform pg_temp.ck(p_name, false, 'error: ' || sqlerrm);
end $$;

create function pg_temp.errs(p_name text, p_sql text, p_expected text) returns void language plpgsql as $$
declare r text;
begin
  begin
    execute pg_temp.sub(p_sql);
  exception when others then r := sqlerrm;
  end;
  perform pg_temp.ck(p_name, r is not distinct from p_expected, 'got ' || coalesce(r, 'no error') || ', want ' || coalesce(p_expected, 'no error'));
end $$;

-- Signs in as a login with an email, the way the API does.
create function pg_temp.as_(p_key text) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.f('a_' || p_key), 'role', 'authenticated',
    'email', (select email from auth.users where id = pg_temp.f('a_' || p_key)))::text, true);
  set local role authenticated;
end $$;

create function pg_temp.as_anon() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
end $$;

create function pg_temp.back() returns void language plpgsql as $$
begin reset role; perform set_config('request.jwt.claims', '', true); end $$;

create function pg_temp.login(p_key text, p_email text) returns void language plpgsql as $$
declare v uuid := gen_random_uuid();
begin
  insert into auth.users (id, aud, role, email) values (v, 'authenticated', 'authenticated', p_email);
  perform pg_temp.put('a_' || p_key, v);
end $$;
-- ===================================================================== fixtures

select pg_temp.login('ada', 'ada@lakeside.invalid');
select pg_temp.login('ben', 'ben@lakeside.invalid');
select pg_temp.login('other', 'other@far.invalid');
select pg_temp.login('cal', 'cal@lakeside.invalid');

insert into public.schools (slug, name, timezone, student_domains, staff_domains)
values ('lakeside', 'Lakeside', 'America/Los_Angeles', array['students.lakeside.invalid'], array['lakeside.invalid']),
       ('far-away', 'Far Away', 'America/New_York', '{}', array['far.invalid']);
select pg_temp.put('LAKE', (select id from public.schools where slug = 'lakeside'));
select pg_temp.put('FAR', (select id from public.schools where slug = 'far-away'));
insert into public.people (school_id, auth_user_id, email, full_name, role, is_admin, status) values
  (pg_temp.f('LAKE'), pg_temp.f('a_ada'), 'ada@lakeside.invalid', 'Ada', 'staff', true, 'active'),
  (pg_temp.f('LAKE'), pg_temp.f('a_ben'), 'ben@lakeside.invalid', 'Ben', 'staff', false, 'active'),
  (pg_temp.f('FAR'), pg_temp.f('a_other'), 'other@far.invalid', 'Other', 'staff', true, 'active'),
  (pg_temp.f('LAKE'), pg_temp.f('a_cal'), 'cal@lakeside.invalid', 'Cal', 'staff', true, 'disabled');

-- ===================================================================== happy path

select pg_temp.as_('ada');
select pg_temp.eq('U1 an admin renames the school and moves its zone, and gets the old values back', $q$select public.update_school_profile('  Lakeside   High ', 'America/Chicago')::text$q$, '{"name": "Lakeside", "timezone": "America/Los_Angeles"}');
select pg_temp.eq('U2 the name is cleaned and both are stored', $q$select name || '|' || timezone from public.schools where id = {LAKE}$q$, 'Lakeside High|America/Chicago');
select pg_temp.eq('U3 the domains are unchanged', $q$select student_domains::text || staff_domains::text from public.schools where id = {LAKE}$q$, '{students.lakeside.invalid}{lakeside.invalid}');
select pg_temp.eq('U4 undo is the same call with the old values', $q$select public.update_school_profile('Lakeside', 'America/Los_Angeles') ->> 'name'$q$, 'Lakeside High');
select pg_temp.eq('U5 and puts them back', $q$select name || '|' || timezone from public.schools where id = {LAKE}$q$, 'Lakeside|America/Los_Angeles');
select pg_temp.back();
select pg_temp.eq('U6 another school is untouched', $q$select name || '|' || timezone from public.schools where id = {FAR}$q$, 'Far Away|America/New_York');
select pg_temp.as_('other');
select pg_temp.eq('U6b an admin of another school edits only their own', $q$select public.update_school_profile('Far Away High', 'UTC') ->> 'name'$q$, 'Far Away');
select pg_temp.back();
select pg_temp.eq('U6c their school changed', $q$select name || '|' || timezone from public.schools where id = {FAR}$q$, 'Far Away High|UTC');
select pg_temp.eq('U6d and Lakeside did not', $q$select name || '|' || timezone from public.schools where id = {LAKE}$q$, 'Lakeside|America/Los_Angeles');

-- ===================================================================== each code

select pg_temp.as_('ben');
select pg_temp.errs('U7 a staff member without admin power is refused', $q$select public.update_school_profile('Ben High', 'UTC')$q$, 'not_an_admin');

select pg_temp.as_('cal');
select pg_temp.errs('U7b a disabled admin is refused', $q$select public.update_school_profile('Cal High', 'UTC')$q$, 'not_an_admin');

select pg_temp.as_('ada');
select pg_temp.errs('U8 a blank name is refused', $q$select public.update_school_profile('   ', 'UTC')$q$, 'bad_name');
select pg_temp.errs('U9 an over-long name is refused', $q$select public.update_school_profile(repeat('x', 81), 'UTC')$q$, 'bad_name');
select pg_temp.errs('U10 the timezone must be a real IANA name', $q$select public.update_school_profile('Lakeside', 'Mars/Olympus')$q$, 'bad_timezone');
select pg_temp.errs('U11 a missing timezone is refused too', $q$select public.update_school_profile('Lakeside', null)$q$, 'bad_timezone');
select pg_temp.back();
select pg_temp.eq('U12 refusals change nothing', $q$select name || '|' || timezone from public.schools where id = {LAKE}$q$, 'Lakeside|America/Los_Angeles');

select pg_temp.as_anon();
select pg_temp.errs('U13 anon cannot call it at all', $q$select public.update_school_profile('Ghost', 'UTC')$q$, 'permission denied for function update_school_profile');

-- ===================================================================== summary

select pg_temp.back();
\o
\set QUIET off
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from res;
select n, name from res where not ok order by n;
do $$
declare v_fail integer;
begin
  select count(*) into v_fail from res where not ok;
  if v_fail > 0 then raise exception 'update_school_profile: % assertion(s) failed', v_fail; end if;
end $$;
rollback;
