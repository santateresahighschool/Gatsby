-- A student join link for a school that starts with no student domains (migration 20270107110000_join_link_student_any_address, ADR 0041).
-- Runs only where join links exist (the join-links migration); elsewhere it passes with nothing to check.
-- Self-asserting, always rolls back. Addresses end in .invalid.

\set ON_ERROR_STOP on
\set QUIET on
begin;
\o /dev/null

create temp table res (n serial primary key, name text not null, ok boolean not null);
create temp table fx (k text primary key, v uuid not null);
create temp table tkn (k text primary key, v text not null);
grant all on res, fx, tkn to public;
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

create function pg_temp.tk(p_key text) returns text language sql stable as $$ select v from tkn where k = p_key $$;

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

select to_regprocedure('public.join_with_link(text,integer,text)') is not null as has_links \gset
\if :has_links

select pg_temp.login('amy', 'amy@sunrise-dist.invalid');
select pg_temp.login('maya', 'maya@sunrise-dist.invalid');
select pg_temp.login('pat', 'pat@sunrise-dist.invalid');
select pg_temp.login('kid', 'kid@other-dist.invalid');
select pg_temp.login('gmail', 'kid2@gmail.com');
select pg_temp.login('kid3', 'kid3@other-dist.invalid');
select pg_temp.login('late', 'late@sunrise-dist.invalid');

select pg_temp.as_('amy');
select public.create_school('Sunrise High', 'UTC', true, 'sunrise-high');
select pg_temp.back();
select pg_temp.put('S', (select id from public.schools where slug = 'sunrise-high'));
insert into tkn (k, v) select kind, token from public.join_links where school_id = pg_temp.f('S') and revoked_at is null;

-- ===================================================================== a student on the staff domain

select pg_temp.eq('J1 the new school has no student domains', $q$select student_domains::text from public.schools where id = {S}$q$, '{}');

-- Signing in as a student on the advisor's domain makes a staff row with no power.
select pg_temp.as_('maya');
select pg_temp.eq('J2 sign-in makes a staff row for a student on the staff domain', $q$select role || status || is_admin::text from public.claim_person({S})$q$, 'staffactivefalse');
select pg_temp.errs('J3 the student link needs a grade to convert it', format($q$select public.join_with_link(%L)$q$, pg_temp.tk('student')), 'bad_grade');
select pg_temp.eq('J4 and a refusal leaves the row as it was', $q$select role from public.people where auth_user_id = auth.uid()$q$, 'staff');
select pg_temp.eq('J5 the student link makes that row an active student with the grade', format($q$select role || status || grade from public.join_with_link(%L, 10)$q$, pg_temp.tk('student')), 'studentactive10');
select pg_temp.eq('J6 it is the same person, not a second one', $q$select count(*)::text from public.people where school_id = {S} and email = 'maya@sunrise-dist.invalid'$q$, '1');
select pg_temp.eq('J7 and a repeat changes nothing', format($q$select role || status || grade from public.join_with_link(%L, 12)$q$, pg_temp.tk('student')), 'studentactive10');

-- A pending powerless staff row converts the same way.
select pg_temp.as_('pat');
select public.claim_person(pg_temp.f('S'));
select pg_temp.back();
update public.people set status = 'pending' where email = 'pat@sunrise-dist.invalid' and school_id = pg_temp.f('S');
select pg_temp.as_('pat');
select pg_temp.eq('J8 a pending powerless staff row becomes an active student', format($q$select role || status || grade from public.join_with_link(%L, 11)$q$, pg_temp.tk('student')), 'studentactive11');

-- Power is never taken away by a student link.
select pg_temp.as_('amy');
select pg_temp.eq('J9 an admin opening the student link stays an admin', format($q$select role || is_admin::text from public.join_with_link(%L, 10)$q$, pg_temp.tk('student')), 'stafftrue');
select pg_temp.back();
select pg_temp.as_('late');
select public.claim_person(pg_temp.f('S'));
select pg_temp.back();
insert into public.access_grants (school_id, person_id, capability, scope_kind, granted_by)
select pg_temp.f('S'), p.id, 'plan', 'all', (select id from public.people where email = 'amy@sunrise-dist.invalid' and school_id = pg_temp.f('S'))
  from public.people p where p.email = 'late@sunrise-dist.invalid' and p.school_id = pg_temp.f('S');
select pg_temp.as_('late');
select pg_temp.eq('J10 staff holding a grant stay staff', format($q$select role from public.join_with_link(%L, 10)$q$, pg_temp.tk('student')), 'staff');

-- ===================================================================== any non-webmail address joins by the link

select pg_temp.as_('kid');
select pg_temp.eq('J11 an address on no school domain joins as an active student', format($q$select role || status || grade from public.join_with_link(%L, 9)$q$, pg_temp.tk('student')), 'studentactive9');
select pg_temp.as_('gmail');
select pg_temp.errs('J12 a personal mailbox cannot join by the student link', format($q$select public.join_with_link(%L, 9)$q$, pg_temp.tk('student')), 'domain_not_allowed');
select pg_temp.as_('kid3');
select pg_temp.errs('J13 the staff link still needs a staff domain', format($q$select public.join_with_link(%L)$q$, pg_temp.tk('staff')), 'domain_not_allowed');
select pg_temp.back();
select pg_temp.eq('J14 the school did not gain a student domain', $q$select student_domains::text from public.schools where id = {S}$q$, '{}');
\endif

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
  if v_fail > 0 then raise exception 'join_link_students: % assertion(s) failed', v_fail; end if;
end $$;
rollback;
