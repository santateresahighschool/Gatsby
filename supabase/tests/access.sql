-- Access rules backend test (migration 20261221040000_access_grants).
-- One self-asserting script that builds its own school and people, checks the scoped-admin rules, prints a
-- summary and always rolls back. Run against a scratch database (migrations replayed) as the postgres role:
--   psql -v ON_ERROR_STOP=1 -f supabase/tests/access.sql
-- Addresses end in @pilot-test.invalid. Any failed assertion makes the script end with an error.

\set ON_ERROR_STOP on
\set QUIET on
begin;
\o /dev/null

-- ===================================================================== harness

create temp table res (n serial primary key, name text not null, ok boolean not null);
create temp table fx (k text primary key, v uuid not null);
create temp table jv (k text primary key, v jsonb);
grant all on res, fx, jv to public;
grant all on sequence res_n_seq to public;

create function pg_temp.ck(p_name text, p_ok boolean, p_detail text default null) returns void
language plpgsql as $$
begin
  insert into res (name, ok) values (p_name, coalesce(p_ok, false));
  if not coalesce(p_ok, false) then
    raise warning 'FAIL: % %', p_name, coalesce('[' || p_detail || ']', '');
  end if;
end $$;

create function pg_temp.f(p_key text) returns uuid language plpgsql as $$
declare r uuid;
begin
  select x.v into r from fx x where x.k = p_key;
  if r is null then raise exception 'fx key missing: %', p_key; end if;
  return r;
end $$;

create function pg_temp.put(p_key text, p_val uuid) returns uuid language sql as $$
  insert into fx (k, v) values (p_key, p_val) on conflict (k) do update set v = excluded.v returning v
$$;

-- Replaces {key} with the quoted uuid stored under that key.
create function pg_temp.sub(p_sql text) returns text language plpgsql as $$
declare r record; s text := p_sql;
begin
  for r in select k, v from fx order by length(k) desc loop
    s := replace(s, '{' || r.k || '}', quote_literal(r.v::text) || '::uuid');
  end loop;
  return s;
end $$;

-- First column of the first row as text, run as the current role.
create function pg_temp.val(p_sql text) returns text language plpgsql as $$
declare r text;
begin
  execute pg_temp.sub(p_sql) into r;
  return r;
end $$;

-- The error message, or null when the statement succeeds.
create function pg_temp.err(p_sql text) returns text language plpgsql as $$
begin
  execute pg_temp.sub(p_sql);
  return null;
exception when others then
  return sqlerrm;
end $$;

create function pg_temp.t(p_name text, p_sql text) returns void language plpgsql as $$
declare r text;
begin
  r := pg_temp.val(p_sql);
  perform pg_temp.ck(p_name, r = 'true', 'got ' || coalesce(r, 'null'));
exception when others then
  perform pg_temp.ck(p_name, false, 'error: ' || sqlerrm);
end $$;

create function pg_temp.eq(p_name text, p_sql text, p_expected text) returns void language plpgsql as $$
declare r text;
begin
  r := pg_temp.val(p_sql);
  perform pg_temp.ck(p_name, r is not distinct from p_expected,
                     'got ' || coalesce(r, 'null') || ', want ' || coalesce(p_expected, 'null'));
exception when others then
  perform pg_temp.ck(p_name, false, 'error: ' || sqlerrm);
end $$;

create function pg_temp.errs(p_name text, p_sql text, p_expected text) returns void language plpgsql as $$
declare r text;
begin
  r := pg_temp.err(p_sql);
  perform pg_temp.ck(p_name, r is not distinct from p_expected,
                     'got ' || coalesce(r, 'no error') || ', want ' || coalesce(p_expected, 'no error'));
end $$;

create function pg_temp.errl(p_name text, p_sql text, p_pattern text) returns void language plpgsql as $$
declare r text;
begin
  r := pg_temp.err(p_sql);
  perform pg_temp.ck(p_name, r like p_pattern, 'got ' || coalesce(r, 'no error') || ', want like ' || p_pattern);
end $$;

-- Stores a statement's single text result (json) for later assertions.
create function pg_temp.runj(p_key text, p_sql text) returns void language plpgsql as $$
declare r text;
begin
  begin
    execute pg_temp.sub(p_sql) into r;
    insert into jv (k, v) values (p_key, r::jsonb) on conflict (k) do update set v = excluded.v;
  exception when others then
    insert into jv (k, v) values (p_key, jsonb_build_object('error', sqlerrm))
      on conflict (k) do update set v = excluded.v;
  end;
end $$;

create function pg_temp.getj(p_key text) returns jsonb language sql stable as $$
  select v from jv where k = p_key
$$;

create function pg_temp.reasons(p_key text) returns text language sql stable as $$
  select coalesce(string_agg(e ->> 'reason', ',' order by e ->> 'reason'), '')
    from jsonb_array_elements(pg_temp.getj(p_key) -> 'skipped') e
$$;

-- Runs a statement returning one uuid and stores it under a key.
create function pg_temp.putq(p_key text, p_sql text) returns void language plpgsql as $$
declare r uuid;
begin
  execute pg_temp.sub(p_sql) into r;
  perform pg_temp.put(p_key, r);
end $$;

create function pg_temp.back() returns void language plpgsql as $$
begin reset role; end $$;

-- Acts as a person (by fixture key), through the same path the API uses.
create function pg_temp.as_(p_key text) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.f('a_' || p_key))::text, true);
  set local role authenticated;
end $$;

create function pg_temp.as_anon() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', '{}', true);
  set local role anon;
end $$;

create function pg_temp.today() returns date language sql stable as $$
  select (now() at time zone 'America/Los_Angeles')::date
$$;

-- Local wall clock time today in the test school's zone.
create function pg_temp.lt(h integer, m integer default 0) returns timestamptz language sql stable as $$
  select (pg_temp.today() + make_time(h, m, 0)) at time zone 'America/Los_Angeles'
$$;

-- Registers every active signup of the fixtures under g_<shift>_<person>.
create function pg_temp.snap() returns void language plpgsql as $$
begin
  reset role;
  insert into fx (k, v)
  select 'g_' || fs.k || '_' || fp.k, g.id
    from public.signups g
    join fx fs on fs.v = g.shift_id
    join fx fp on fp.v = g.person_id
   where g.state = 'active'
  on conflict (k) do update set v = excluded.v;
end $$;

-- ===================================================================== fixtures

create function pg_temp.mkp(p_key text, p_school uuid, p_role text, p_admin boolean default false,
  p_status text default 'active', p_name text default null) returns void language plpgsql as $$
declare v_auth uuid := gen_random_uuid(); v_id uuid;
begin
  insert into auth.users (id, aud, role, email)
  values (v_auth, 'authenticated', 'authenticated', p_key || '@pilot-test.invalid');
  insert into public.people (school_id, auth_user_id, email, full_name, role, status, grade)
  values (p_school, v_auth, p_key || '@pilot-test.invalid', coalesce(p_name, 'Person ' || upper(p_key)),
          p_role, p_status, case when p_role = 'student' then 10 end)
  returning id into v_id;
  if p_admin then update public.people set is_admin = true where id = v_id; end if;
  perform pg_temp.put(p_key, v_id);
  perform pg_temp.put('a_' || p_key, v_auth);
end $$;

create function pg_temp.mkev(p_key text, p_title text, p_start interval, p_end interval) returns void
language plpgsql as $$
declare v_id uuid;
begin
  insert into public.events (school_id, title, location, credit_rule, fixed_hours, drop_in, created_by)
  values (pg_temp.f('T'), p_title, 'Gym', 'fixed', 2, false, pg_temp.f('adm1')) returning id into v_id;
  perform pg_temp.put(p_key, v_id);
  insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity)
  values (v_id, pg_temp.f('T'), now() + p_start, now() + p_end, 5);
end $$;

do $$
declare v_t uuid; v_id uuid;
begin
  insert into public.schools (slug, name, timezone, staff_domains)
  values ('pilot-acc-' || substr(md5(random()::text), 1, 10), 'Access Test School', 'America/Los_Angeles',
          array['staff.pilot-test.invalid']) returning id into v_t;
  perform pg_temp.put('T', v_t);
  insert into public.terms (school_id, name, starts_on, ends_on)
  values (v_t, 'Now', current_date - 30, current_date + 30);
  perform pg_temp.mkp('adm1', v_t, 'staff', true);
  perform pg_temp.mkp('adm2', v_t, 'staff', true);
  perform pg_temp.mkp('st1', v_t, 'staff');
  perform pg_temp.mkp('st2', v_t, 'staff');
  perform pg_temp.mkp('stu1', v_t, 'student');
  perform pg_temp.mkp('stu2', v_t, 'student');
  perform pg_temp.mkp('dis1', v_t, 'staff', false, 'disabled');
  insert into auth.users (id, aud, role, email)
  values (gen_random_uuid(), 'authenticated', 'authenticated', 'newbie@staff.pilot-test.invalid')
  returning id into v_id;
  perform pg_temp.put('a_newbie', v_id);

  insert into public.groups (school_id, name) values (v_t, 'Athletics') returning id into v_id;
  perform pg_temp.put('grp', v_id);
  perform pg_temp.mkev('evNow', 'In progress', interval '-1 hour', interval '1 hour');
  perform pg_temp.mkev('evStarted', 'Started after expiry', interval '-2 minutes', interval '2 hours');
  perform pg_temp.mkev('evOver', 'Already over', interval '-3 hours', interval '-1 hour');
  perform pg_temp.mkev('evFuture', 'Tomorrow', interval '1 day', interval '1 day 2 hours');
  update public.events set group_id = pg_temp.f('grp') where id = pg_temp.f('evFuture');
end $$;

-- ===================================================================== admin and non-admin

select pg_temp.as_('adm1');
select pg_temp.t('A1 admin is_admin and is_teacher', $q$select public.is_admin() and public.is_teacher() and public.is_console()$q$);
select pg_temp.as_('st1');
select pg_temp.t('A2 plain staff is not admin, teacher or console', $q$select not public.is_admin() and not public.is_teacher() and not public.is_console()$q$);
select pg_temp.t('A3 plain staff holds no capability', $q$select not public.can('plan') and not public.can('review', {evFuture})$q$);
select pg_temp.as_('stu1');
select pg_temp.t('A4 student is none of them', $q$select not public.is_admin() and not public.is_teacher() and not public.is_console()$q$);
select pg_temp.back();

-- Every function that still asks is_teacher() refuses plain staff and students before doing anything.
do $$
declare r record; v_args text; v_bad text := ''; v_n integer := 0; v_err text; k text;
begin
  foreach k in array array['st1', 'stu1'] loop
    perform pg_temp.as_(k);
    for r in select p.oid, p.proname, pg_get_function_identity_arguments(p.oid) as ia
               from pg_proc p join pg_namespace n on n.oid = p.pronamespace
              where n.nspname = 'public' and p.prosrc like '%is_teacher()%' and p.prokind = 'f'
                and p.prorettype <> 'trigger'::regtype and p.proname not in ('is_teacher', 'sms_status', 'import_apply')
                and has_function_privilege('authenticated', p.oid, 'execute') loop
      select coalesce(string_agg('null::' || format_type(t, null), ', '), '') into v_args
        from unnest((select proargtypes::oid[] from pg_proc where oid = r.oid)) t;
      v_err := pg_temp.err(format('select * from public.%I(%s)', r.proname, v_args));
      v_n := v_n + 1;
      if v_err is distinct from 'not_a_teacher' then
        v_bad := v_bad || k || ':' || r.proname || '=' || coalesce(v_err, 'ok') || ' ';
      end if;
    end loop;
  end loop;
  reset role;
  perform pg_temp.ck('A5 every is_teacher() RPC refuses non-admins (' || v_n || ' calls)', v_n > 20 and v_bad = '', v_bad);
end $$;

-- import_apply names its run before it asks who is calling, so the null-argument sweep above sees run_not_found; here it gets a real run.
select pg_temp.putq('imp', $q$insert into public.import_runs (school_id, kind) select school_id, 'sug' from public.people where id = {st1} returning id$q$);
select pg_temp.as_('st1');
select pg_temp.errs('A5b plain staff cannot apply an import', $q$select public.import_apply({imp})$q$, 'not_an_admin');
select pg_temp.as_('stu1');
select pg_temp.errs('A5b a student cannot apply an import', $q$select public.import_apply({imp})$q$, 'not_an_admin');
select pg_temp.back();

-- sms_status filters instead of raising, so it is checked on its rows.
select pg_temp.as_('st1');
select pg_temp.eq('A6 plain staff sees no sms status rows', $q$select count(*)::text from public.sms_status()$q$, '0');
select pg_temp.back();

-- ===================================================================== last admin

select pg_temp.as_('adm1');
select pg_temp.eq('L1 admin makes plain staff an admin', $q$select (public.set_admin({st2}, true, 'Person ST2')).is_admin::text$q$, 'true');
select pg_temp.errs('L2 wrong confirm name refused', $q$select public.set_admin({st2}, false, 'nope')$q$, 'name_mismatch');
select pg_temp.eq('L3 admin turns another admin off', $q$select (public.set_admin({st2}, false, 'Person ST2')).is_admin::text$q$, 'false');
select pg_temp.eq('L4 admin on and off both logged', $q$select count(*)::text from public.access_log where target_id = {st2} and action in ('admin_on', 'admin_off')$q$, '2');
select pg_temp.errs('L5 student cannot be admin', $q$select public.set_admin({stu1}, true, 'Person STU1')$q$, 'admin_must_be_staff');
select pg_temp.back();
update public.people set is_admin = false where id = pg_temp.f('adm2');
select pg_temp.errs('L6 last admin cannot be turned off', $q$update public.people set is_admin = false where id = {adm1}$q$, 'last_admin');
select pg_temp.errs('L7 last admin cannot be disabled', $q$update public.people set status = 'disabled' where id = {adm1}$q$, 'last_admin');
select pg_temp.as_('adm1');
select pg_temp.errs('L8 set_admin off refused for the last admin', $q$select public.set_admin({adm1}, false, 'Person ADM1')$q$, 'last_admin');
select pg_temp.back();
update public.people set is_admin = true where id = pg_temp.f('adm2');

-- ===================================================================== grants

select pg_temp.as_('adm1');
select pg_temp.errs('G1 student gets door only', $q$select public.grant_access({stu1}, array['plan'], 'all')$q$, 'students_door_only');
select pg_temp.errs('G2 grades is school-wide only', $q$select public.grant_access({st1}, array['grades'], 'audience', 'students')$q$, 'grades_school_only');
select pg_temp.errs('G3 cannot grant yourself', $q$select public.grant_access({adm1}, array['plan'], 'all')$q$, 'cannot_grant_self');
select pg_temp.errs('G4 expiry in the past refused', $q$select public.grant_access({st1}, array['plan'], 'all', null, null, now() - interval '1 hour')$q$, 'expiry_in_past');
select pg_temp.errs('G5 disabled account refused', $q$select public.grant_access({dis1}, array['plan'], 'all')$q$, 'account_disabled');
select pg_temp.eq('G6 student door grant works', $q$select count(*)::text from public.grant_access({stu1}, array['door'], 'event', null, {evNow})$q$, '1');
select pg_temp.runj('g_a', $q$select jsonb_agg(id) from public.grant_access({st1}, array['plan', 'review'], 'group', null, {grp})$q$);
select pg_temp.runj('g_b', $q$select jsonb_agg(id) from public.grant_access({st1}, array['plan', 'review'], 'group', null, {grp})$q$);
select pg_temp.back();
select pg_temp.eq('G8 double grant leaves one live row per capability', $q$select count(*)::text from public.access_grants where person_id = {st1} and revoked_at is null$q$, '2');
select pg_temp.eq('G9 double grant returns nothing new', $q$select coalesce(pg_temp.getj('g_b')::text, 'null')$q$, 'null');
select pg_temp.as_('adm1');
select pg_temp.eq('G10 a new expiry renews the live row', $q$select count(*)::text from public.grant_access({st1}, array['plan'], 'group', null, {grp}, now() + interval '3 days')$q$, '1');
select pg_temp.back();
select pg_temp.eq('G11 renewal kept one live row and logged renew', $q$select (select count(*) from public.access_grants where person_id = {st1} and capability = 'plan' and revoked_at is null)::text || (select count(*) from public.access_log where target_id = {st1} and action = 'renew')::text$q$, '11');

select pg_temp.as_('st1');
select pg_temp.t('G12 group grant covers the group event', $q$select public.can('plan', {evFuture})$q$);
select pg_temp.t('G13 group grant does not cover other events', $q$select not public.can('plan', {evNow})$q$);
select pg_temp.t('G14 holder is console but not admin', $q$select public.is_console() and not public.is_admin()$q$);
select pg_temp.eq('G15 my_events lists exactly the group event', $q$select count(*)::text from public.my_events('plan')$q$, '1');
select pg_temp.back();

select pg_temp.as_('adm1');
select pg_temp.runj('rv', $q$select to_jsonb(public.revoke_access(array(select id from public.access_grants where person_id = {st1} and revoked_at is null)))$q$);
select pg_temp.back();
select pg_temp.eq('G16 revoke closes both grants', $q$select pg_temp.getj('rv')::text$q$, '2');
select pg_temp.as_('st1');
select pg_temp.t('G17 revoked grant no longer grants', $q$select not public.can('plan', {evFuture}) and not public.is_console()$q$);
select pg_temp.as_('adm1');
select pg_temp.eq('G18 restore brings both back', $q$select count(*)::text from public.restore_access(array(select id from public.access_grants where person_id = {st1} and revoked_reason = 'revoked'))$q$, '2');
select pg_temp.eq('G19 restore twice is a no-op', $q$select count(*)::text from public.restore_access(array(select id from public.access_grants where person_id = {st1} and revoked_reason = 'revoked'))$q$, '0');
select pg_temp.back();
select pg_temp.as_('st1');
select pg_temp.t('G20 restored grant works again', $q$select public.can('plan', {evFuture})$q$);
select pg_temp.back();

-- ===================================================================== expiry without the cron

insert into public.access_grants (school_id, person_id, capability, scope_kind, scope_audience, granted_by, granted_at, expires_at)
values (pg_temp.f('T'), pg_temp.f('st2'), 'message', 'all', null, pg_temp.f('adm1'), now() - interval '2 hours', now() - interval '1 minute');
select pg_temp.as_('st2');
select pg_temp.t('E1 expired grant is dead before any cron ran', $q$select not public.can('message') and not public.is_console()$q$);
select pg_temp.back();
select pg_temp.eq('E2 nightly job logs the expiry once', $q$select (public.log_expired_access())::text || (public.log_expired_access())::text$q$, '10');

-- ===================================================================== door grace

insert into public.access_grants (school_id, person_id, capability, scope_kind, scope_id, granted_by, granted_at, expires_at)
select pg_temp.f('T'), pg_temp.f('st2'), 'door', 'event', pg_temp.f(e), pg_temp.f('adm1'), now() - interval '4 hours', now() - interval '5 minutes'
  from unnest(array['evNow', 'evStarted', 'evOver']) e;
select pg_temp.as_('st2');
select pg_temp.t('D1 expired door grant works for a shift that began before it expired', $q$select public.can('door', {evNow})$q$);
select pg_temp.t('D2 not for a shift that began after it expired', $q$select not public.can('door', {evStarted})$q$);
select pg_temp.t('D3 not once the shift is over', $q$select not public.can('door', {evOver})$q$);
select pg_temp.t('D4 grace is door only', $q$select not public.can('plan', {evNow})$q$);
select pg_temp.back();

-- ===================================================================== disabling a person

select pg_temp.as_('adm1');
select pg_temp.eq('X1 grant a staff member a school-wide capability', $q$select count(*)::text from public.grant_access({st2}, array['plan'], 'all')$q$, '1');
select pg_temp.back();
update public.people set status = 'disabled' where id = pg_temp.f('st2');
select pg_temp.eq('X2 disabling revokes every live grant', $q$select count(*)::text from public.access_grants where person_id = {st2} and revoked_at is null$q$, '0');
select pg_temp.t('X3 and logs auto_revoke', $q$select exists (select 1 from public.access_log where target_id = {st2} and action = 'auto_revoke')$q$);

-- ===================================================================== log is append-only

select pg_temp.errl('P1 log rows cannot be updated', $q$update public.access_log set action = 'x'$q$, '%append%');
select pg_temp.errl('P2 log rows cannot be deleted', $q$delete from public.access_log$q$, '%append%');

-- ===================================================================== archive takes scoped grants

update public.groups set archived_at = now() where id = pg_temp.f('grp');
select pg_temp.eq('Y1 archiving the group revokes its grants', $q$select count(*)::text from public.access_grants where scope_kind = 'group' and revoked_at is null$q$, '0');

-- ===================================================================== claim_person

select pg_temp.as_anon();
select pg_temp.back();
do $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.f('a_newbie'), 'email', 'newbie@staff.pilot-test.invalid')::text, true);
  set local role authenticated;
end $$;
select pg_temp.eq('C1 unknown staff-domain login becomes active staff', $q$select (select role || status from public.claim_person())$q$, 'staffactive');
select pg_temp.t('C2 and has no admin power at all', $q$select not public.is_admin() and not public.is_teacher() and not public.is_console()$q$);
select pg_temp.back();

-- ===================================================================== summary

\o
\set QUIET off
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from res;
select n, name from res where not ok order by n;
do $$
declare v_fail integer;
begin
  select count(*) into v_fail from res where not ok;
  if v_fail > 0 then raise exception 'access: % assertion(s) failed', v_fail; end if;
end $$;
rollback;
