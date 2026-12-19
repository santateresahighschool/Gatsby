-- Groups and class period (migration 20270112100000_groups_and_period): an adviser makes tags, students claim them at join,
-- the adviser confirms or removes, and a student fixes their own name afterwards. Self-asserting, always rolls back.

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
select to_regprocedure('public.group_create(text)') is not null as has_groups \gset
\if :has_groups

select pg_temp.login('amy', 'amy@sunrise-dist.invalid');
select pg_temp.login('kid', 'kid@other-dist.invalid');
select pg_temp.login('kid2', 'kid2@other-dist.invalid');
select pg_temp.as_('amy');
select public.create_school('Sunrise High', 'UTC', true, 'sunrise-high');
select pg_temp.back();
select pg_temp.put('S', (select id from public.schools where slug = 'sunrise-high'));
insert into tkn (k, v) select kind, token from public.join_links where school_id = pg_temp.f('S') and revoked_at is null;

-- ===================================================================== adviser makes tags
select pg_temp.as_('amy');
select pg_temp.eq('G1 an adviser makes a group', $q$select name from public.group_create('  ASB   exec ')$q$, 'ASB exec');
select pg_temp.errs('G2 the same name in other case is refused', $q$select public.group_create('asb EXEC')$q$, 'group_exists');
select pg_temp.errs('G3 a one letter name is refused', $q$select public.group_create('x')$q$, 'bad_group_name');
select public.group_create('Class officers');
select pg_temp.back();
select pg_temp.put('exec', (select id from public.groups where school_id = pg_temp.f('S') and name = 'ASB exec'));
select pg_temp.put('off', (select id from public.groups where school_id = pg_temp.f('S') and name = 'Class officers'));

-- ===================================================================== the join page lists them
select pg_temp.as_anon();
select pg_temp.eq('G4 anyone with the link sees the groups, sorted', format($q$select public.join_link_info(%L) -> 'groups' -> 0 ->> 'name'$q$, pg_temp.tk('student')), 'ASB exec');
select pg_temp.back();

-- ===================================================================== a student joins with period and groups
select pg_temp.as_('kid');
select pg_temp.eq('G5 join stores the period', format($q$select period::text from public.join_with_link(%L, 10, 'Kid One', 6, array[{exec}, {off}])$q$, pg_temp.tk('student')), '6');
select pg_temp.eq('G6 the claims wait for the adviser', $q$select count(*) filter (where confirmed_at is null and self_reported)::text from public.group_members where person_id = (select public.current_person_id())$q$, '2');
select pg_temp.errs('G7 a bad period refuses the whole join', format($q$select public.join_with_link(%L, 10, 'Kid Two', 12)$q$, pg_temp.tk('student')), 'bad_period');
select pg_temp.eq('G8 a repeat join does not duplicate claims', format($q$select count(*)::text from (select public.join_with_link(%L, 10, 'Kid One', 6, array[{exec}]) ) x, public.group_members where person_id = (select public.current_person_id())$q$, pg_temp.tk('student')), '2');
select pg_temp.back();
select pg_temp.put('kidp', (select id from public.people where email = 'kid@other-dist.invalid'));

-- a student sees only their own memberships; an adviser sees all
select pg_temp.as_('kid2');
select public.join_with_link(pg_temp.tk('student'), 11, 'Kid Two', null, array[pg_temp.f('exec')]);
select pg_temp.eq('G9 a student reads only their own group rows', $q$select count(*)::text from public.group_members$q$, '1');
select pg_temp.eq('G10 no period stays empty', $q$select coalesce(period::text, 'none') from public.people where auth_user_id = auth.uid()$q$, 'none');
select pg_temp.errs('G11 a student cannot make a group', $q$select public.group_create('Sneaky')$q$, 'not_a_teacher');
select pg_temp.errs('G12 a student cannot confirm', $q$select public.group_set_members({exec}, array[{kidp}], true)$q$, 'not_a_teacher');
select pg_temp.errs('G12a a student cannot restore claims', $q$select public.group_restore_claims({exec}, array[{kidp}])$q$, 'not_a_teacher');
select pg_temp.back();

-- ===================================================================== adviser confirms and removes
select pg_temp.as_('amy');
select pg_temp.eq('G13 the adviser sees every row', $q$select count(*)::text from public.group_members$q$, '3');
select pg_temp.eq('G14 confirming changes the waiting claim', $q$select public.group_set_members({exec}, array[{kidp}], true)::text$q$, '1');
select pg_temp.eq('G15 and the claim is now confirmed', $q$select (confirmed_at is not null)::text from public.group_members where group_id = {exec} and person_id = {kidp}$q$, 'true');
select pg_temp.eq('G16 removing takes the person out', $q$select public.group_set_members({off}, array[{kidp}], false)::text$q$, '1');
select pg_temp.eq('G17 only students can be added', $q$select public.group_set_members({off}, array[(select id from public.people where email = 'amy@sunrise-dist.invalid')], true)::text$q$, '0');
select pg_temp.errs('G18 an unknown group is refused', $q$select public.group_set_members(gen_random_uuid(), array[{kidp}], true)$q$, 'group_not_found');
select pg_temp.eq('G18a undoing a confirm puts the claim back', $q$select public.group_restore_claims({exec}, array[{kidp}])::text$q$, '1');
select pg_temp.eq('G18b and it waits for the adviser again', $q$select (confirmed_at is null and self_reported)::text from public.group_members where group_id = {exec} and person_id = {kidp}$q$, 'true');
select pg_temp.errs('G18c restoring into an unknown group is refused', $q$select public.group_restore_claims(gen_random_uuid(), array[{kidp}])$q$, 'group_not_found');
select public.group_set_members(pg_temp.f('exec'), array[pg_temp.f('kidp')], true);
select pg_temp.back();

-- ===================================================================== profile after joining
select pg_temp.as_('kid');
select pg_temp.eq('G19 a name still equal to the email is replaced', $q$select full_name from public.set_my_profile('Kid Prime', 7)$q$, 'Kid One');
select pg_temp.eq('G20 the period updates', $q$select period::text from public.people where auth_user_id = auth.uid()$q$, '7');
select pg_temp.errs('G21 a short name is refused', $q$select public.set_my_profile('K')$q$, 'bad_name');
select pg_temp.back();
update public.people set full_name = email where email = 'kid@other-dist.invalid';
select pg_temp.as_('kid');
select pg_temp.eq('G22 an email-as-name is filled by the profile ask', $q$select full_name from public.set_my_profile('Kid Prime')$q$, 'Kid Prime');
select pg_temp.back();

-- ===================================================================== deleting a group
select pg_temp.as_('amy');
select public.group_archive(pg_temp.f('off'));
select pg_temp.eq('G23 an archived group leaves the join page', format($q$select jsonb_array_length(public.join_link_info(%L) -> 'groups')::text$q$, pg_temp.tk('student')), '1');
select pg_temp.errs('G24 an unknown group is not found', $q$select public.group_archive(gen_random_uuid())$q$, 'group_not_found');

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
  if v_fail > 0 then raise exception 'groups: % assertion(s) failed', v_fail; end if;
end $$;
rollback;
