-- Staff home test (migration 20261230150000, ADR 0030). The first part builds its own school and always rolls back;
-- the last-slot race needs committed rows and two real connections (dblink), so that part is for a scratch
-- database only (run-sql.sh) and deletes what it made. Needs PGPASSWORD. Addresses end in @pilot-test.invalid.


\set ON_ERROR_STOP on
\set QUIET on
begin;
\o /dev/null

create temp table res (n serial primary key, name text not null, ok boolean not null);
create temp table fx (k text primary key, v uuid not null);
grant all on res, fx to public;
grant all on sequence res_n_seq to public;

create function pg_temp.ck(p_name text, p_ok boolean, p_detail text default null) returns void
language plpgsql as $$
begin
  insert into res (name, ok) values (p_name, coalesce(p_ok, false));
  if not coalesce(p_ok, false) then raise warning 'FAIL: % %', p_name, coalesce('[' || p_detail || ']', ''); end if;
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

create function pg_temp.sub(p_sql text) returns text language plpgsql as $$
declare r record; s text := p_sql;
begin
  for r in select k, v from fx order by length(k) desc loop
    s := replace(s, '{' || r.k || '}', quote_literal(r.v::text) || '::uuid');
  end loop;
  return s;
end $$;

create function pg_temp.val(p_sql text) returns text language plpgsql as $$
declare r text;
begin execute pg_temp.sub(p_sql) into r; return r; end $$;

create function pg_temp.eq(p_name text, p_sql text, p_expected text) returns void language plpgsql as $$
declare r text;
begin
  r := pg_temp.val(p_sql);
  perform pg_temp.ck(p_name, r is not distinct from p_expected, 'got ' || coalesce(r, 'null') || ', want ' || coalesce(p_expected, 'null'));
exception when others then
  perform pg_temp.ck(p_name, false, 'error: ' || sqlerrm);
end $$;

create function pg_temp.errs(p_name text, p_sql text, p_expected text) returns void language plpgsql as $$
declare r text;
begin
  begin execute pg_temp.sub(p_sql); r := null; exception when others then r := sqlerrm; end;
  perform pg_temp.ck(p_name, r is not distinct from p_expected, 'got ' || coalesce(r, 'no error') || ', want ' || coalesce(p_expected, 'no error'));
end $$;

create function pg_temp.as_(p_key text) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.f('a_' || p_key))::text, true);
  set local role authenticated;
end $$;

create function pg_temp.back() returns void language plpgsql as $$
begin reset role; end $$;

create function pg_temp.mkp(p_key text, p_school uuid, p_role text, p_grade integer default 10) returns void language plpgsql as $$
declare v_auth uuid := gen_random_uuid(); v_id uuid;
begin
  insert into auth.users (id, aud, role, email) values (v_auth, 'authenticated', 'authenticated', p_key || '@pilot-test.invalid');
  insert into public.people (school_id, auth_user_id, email, full_name, role, status, grade)
  values (p_school, v_auth, p_key || '@pilot-test.invalid', 'Roles ' || upper(p_key), p_role, 'active',
          case when p_role = 'student' then p_grade end)
  returning id into v_id;
  perform pg_temp.put(p_key, v_id);
  perform pg_temp.put('a_' || p_key, v_auth);
end $$;

create function pg_temp.mksh(p_key text, p_event uuid, p_school uuid, p_start timestamptz, p_hours integer,
  p_cap integer, p_role text, p_aud text, p_pay text) returns void language plpgsql as $$
declare v uuid;
begin
  insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity, role_name, audience, pay)
  values (p_event, p_school, p_start, p_start + make_interval(hours => p_hours), p_cap, p_role, p_aud, p_pay)
  returning id into v;
  perform pg_temp.put(p_key, v);
end $$;

-- ===================================================================== fixtures

do $$
declare v_t uuid; v_e uuid; d timestamptz := date_trunc('hour', now()) + interval '4 days';
begin
  insert into public.schools (slug, name, timezone)
  values ('staffhome-test-' || substr(md5(random()::text), 1, 10), 'Staff Home Test', 'America/Los_Angeles')
  returning id into v_t;
  perform pg_temp.put('T', v_t);
  perform pg_temp.mkp('t1', v_t, 'staff');
  update public.people set is_admin = true where id = pg_temp.f('t1');
  perform pg_temp.mkp('k1', v_t, 'staff');
  perform pg_temp.mkp('k2', v_t, 'staff');
  perform pg_temp.mkp('s1', v_t, 'student');
  insert into public.events (school_id, title, credit_rule, fixed_hours, drop_in, created_by, location)
  values (v_t, 'Basketball', 'fixed', 2, false, pg_temp.f('t1'), 'Gym') returning id into v_e;
  perform pg_temp.put('E', v_e);
  perform pg_temp.mksh('gate', v_e, v_t, d, 2, 1, 'Gate', 'staff', 'paid');
  perform pg_temp.mksh('clock', v_e, v_t, d + interval '1 hour', 2, 2, 'Clock', 'staff', 'paid');
  perform pg_temp.mksh('chain', v_e, v_t, d + interval '2 hours', 2, 3, 'Chain crew', 'both', 'unpaid');
  perform pg_temp.mksh('kids', v_e, v_t, d, 2, 5, 'Scorekeeper', 'students', 'unpaid');
  perform pg_temp.mksh('late', v_e, v_t, now() + interval '10 hours', 2, 2, 'Announcer', 'staff', 'paid');
end $$;

-- ===================================================================== who may ask

select pg_temp.as_('s1');
select pg_temp.errs('not_staff: a student cannot list open staff shifts',
  $q$select count(*) from public.open_staff_shifts(current_date, current_date + 30)$q$, 'not_staff');
select pg_temp.errs('not_staff: a student cannot use staff_drop',
  $q$select public.staff_drop(gen_random_uuid(), null)$q$, 'not_staff');
select pg_temp.errs('not_staff: a student cannot see who is on the night',
  $q$select count(*) from public.staff_on_night({gate})$q$, 'not_staff');
select pg_temp.back();

-- ===================================================================== Open lists staff and both, never students

select pg_temp.as_('k1');
select pg_temp.eq('open: staff and both shifts only',
  $q$select string_agg(role_name, ',' order by starts_at, role_name) from public.open_staff_shifts(current_date, current_date + 30)$q$,
  'Announcer,Gate,Clock,Chain crew');
select pg_temp.eq('open: never a students shift',
  $q$select count(*)::text from public.open_staff_shifts(current_date, current_date + 30) where shift_id = {kids}$q$, '0');
select pg_temp.eq('open: date scoped (tomorrow onward leaves out tonight)',
  $q$select count(*)::text from public.open_staff_shifts(current_date + 3, current_date + 30) where shift_id = {late}$q$, '0');
select pg_temp.eq('open: event title and place come through',
  $q$select event_title || '/' || location || '/' || pay from public.open_staff_shifts(current_date, current_date + 30) where shift_id = {gate}$q$,
  'Basketball/Gym/paid');

-- ===================================================================== claim and clash

select pg_temp.put('g_gate', pg_temp.val($q$select (public.sign_up({gate})).id::text$q$)::uuid);
select pg_temp.eq('claim: first claim on the gate is confirmed', $q$select slot from public.signups where id = {g_gate}$q$, 'confirmed');
select pg_temp.eq('claim: open shows it as mine',
  $q$select mine_slot from public.open_staff_shifts(current_date, current_date + 30) where shift_id = {gate}$q$, 'confirmed');
select pg_temp.eq('clash: the overlapping Clock row names the clash before any tap',
  $q$select clash_title from public.open_staff_shifts(current_date, current_date + 30) where shift_id = {clock}$q$, 'Gate · Basketball');
select pg_temp.eq('clash: the back-to-back Chain crew is not a clash (half-open ranges)',
  $q$select coalesce(clash_title, 'none') from public.open_staff_shifts(current_date, current_date + 30) where shift_id = {chain}$q$, 'none');
select pg_temp.errs('clash: claiming the overlapping shift is refused', $q$select public.sign_up({clock})$q$, 'overlap');
select pg_temp.back();
select pg_temp.eq('clash: nothing was written', $q$select count(*)::text from public.signups where shift_id = {clock}$q$, '0');

select pg_temp.as_('k2');
select pg_temp.eq('night: k2 sees k1 as first name and last initial',
  $q$select name || '/' || role_name from public.staff_on_night({gate})$q$, 'Roles K./Gate');
select pg_temp.back();

-- ===================================================================== early drop, late drop, alert, undo

select pg_temp.as_('k1');
select pg_temp.eq('early drop: more than 48 h out needs no reason',
  $q$select (public.staff_drop({g_gate}, null)).state$q$, 'cancelled');
select pg_temp.back();
select pg_temp.eq('early drop: no alert', $q$select count(*)::text from public.staff_alerts where school_id = {T}$q$, '0');

select pg_temp.as_('k1');
select pg_temp.put('g_late', pg_temp.val($q$select (public.sign_up({late})).id::text$q$)::uuid);
select pg_temp.back();
update public.signups set created_at = now() - interval '1 hour' where id = pg_temp.f('g_late');

select pg_temp.as_('k1');
select pg_temp.errs('late drop: cancel_signup refuses inside the cutoff', $q$select public.cancel_signup({g_late})$q$, 'reason_required');
select pg_temp.errs('late drop: staff_drop needs a reason', $q$select public.staff_drop({g_late}, '  ')$q$, 'reason_required');
select pg_temp.eq('late drop: with a reason it cancels',
  $q$select (public.staff_drop({g_late}, 'Sick kid')).state$q$, 'cancelled');
select pg_temp.eq('alert: the dropper cannot read alerts', $q$select count(*)::text from public.staff_alerts$q$, '0');
select pg_temp.errs('alert: the dropper cannot mark one seen', $q$select public.see_staff_alert(gen_random_uuid())$q$, 'not_admin');
select pg_temp.back();
select pg_temp.as_('t1');
select pg_temp.eq('alert: the admin sees one dropped_late with the reason',
  $q$select kind || '/' || reason from public.staff_alerts where withdrawn_at is null$q$, 'dropped_late/Sick kid');
select pg_temp.back();

select pg_temp.as_('k1');
select pg_temp.eq('undo: undo_staff_drop signs up again',
  $q$select (public.undo_staff_drop({g_late})).state$q$, 'active');
select pg_temp.back();
select pg_temp.eq('undo: the alert is withdrawn',
  $q$select count(*)::text from public.staff_alerts where school_id = {T} and withdrawn_at is not null$q$, '1');

-- the Undo re-created the signup seconds ago, but this shift was already dropped once: the grace does not apply again
select pg_temp.as_('k1');
select pg_temp.put('g_again', pg_temp.val($q$select id::text from public.signups where shift_id = {late} and person_id = {k1} and state = 'active'$q$)::uuid);
select pg_temp.errs('regrab: dropping again inside the grace still needs a reason',
  $q$select public.staff_drop({g_again}, null)$q$, 'reason_required');
select pg_temp.errs('regrab: cancel_signup refuses too', $q$select public.cancel_signup({g_again})$q$, 'reason_required');
select pg_temp.back();

-- a fresh signup (under five minutes old) is an Undo, not a late drop
select pg_temp.as_('k2');
select pg_temp.put('g_late2', pg_temp.val($q$select (public.sign_up({late})).id::text$q$)::uuid);
select pg_temp.eq('late drop: a claim made seconds ago drops freely',
  $q$select (public.cancel_signup({g_late2})).state$q$, 'cancelled');
select pg_temp.back();

-- the cutoff comes from schools.settings
update public.schools set settings = settings || '{"staff.drop_cutoff_hours": 2}' where id = pg_temp.f('T');
select pg_temp.as_('k1');
select pg_temp.put('g_late3', pg_temp.val($q$select id::text from public.signups where shift_id = {late} and person_id = {k1} and state = 'active'$q$)::uuid);
select pg_temp.back();
update public.signups set created_at = now() - interval '1 hour' where id = pg_temp.f('g_late3');
select pg_temp.as_('k1');
select pg_temp.eq('cutoff: with a 2 h setting a drop 10 h out needs no reason',
  $q$select (public.cancel_signup({g_late3})).state$q$, 'cancelled');
select pg_temp.back();

-- a student keeps the old cancel_signup behavior
select pg_temp.as_('s1');
select pg_temp.put('g_kid', pg_temp.val($q$select (public.sign_up({kids})).id::text$q$)::uuid);
select pg_temp.back();
update public.signups set created_at = now() - interval '1 hour' where id = pg_temp.f('g_kid');
select pg_temp.as_('s1');
select pg_temp.eq('student: cancel_signup unchanged', $q$select (public.cancel_signup({g_kid})).state$q$, 'cancelled');
select pg_temp.back();

-- ===================================================================== rerun

\i supabase/migrations/20261230150000_staff_home.sql
select pg_temp.eq('rerun: the migration applies twice', $q$select 'ok'$q$, 'ok');

-- ===================================================================== summary

\o
\set QUIET off
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from res;
select n, name from res where not ok order by n;
do $$
declare v_fail integer;
begin
  select count(*) into v_fail from res where not ok;
  if v_fail > 0 then raise exception 'staff_home: % assertion(s) failed', v_fail; end if;
end $$;
rollback;

-- ===================================================================== last-slot race (committed rows, two connections)

\set QUIET on
\o /dev/null
\getenv pw PGPASSWORD
create extension if not exists dblink schema extensions;
select set_config('race.conn', format('host=%s port=%s dbname=postgres user=postgres password=%s',
  host(inet_server_addr()), inet_server_port(), :'pw'), false);

create table public.staffrace_fx (k text primary key, v uuid not null);

do $$
declare v_s uuid; v_a1 uuid := gen_random_uuid(); v_a2 uuid := gen_random_uuid(); v_a0 uuid := gen_random_uuid();
  v_t uuid; v_e uuid; v_sh uuid; d timestamptz := now() + interval '5 days';
begin
  insert into public.schools (slug, name, timezone)
  values ('staffrace-' || substr(md5(random()::text), 1, 10), 'Staff Race', 'America/Los_Angeles') returning id into v_s;
  insert into auth.users (id, aud, role, email) values
    (v_a0, 'authenticated', 'authenticated', 'sr-t@pilot-test.invalid'),
    (v_a1, 'authenticated', 'authenticated', 'sr-1@pilot-test.invalid'),
    (v_a2, 'authenticated', 'authenticated', 'sr-2@pilot-test.invalid');
  insert into public.people (school_id, auth_user_id, email, full_name, role, status, is_admin)
  values (v_s, v_a0, 'sr-t@pilot-test.invalid', 'Race Admin', 'staff', 'active', true) returning id into v_t;
  insert into public.people (school_id, auth_user_id, email, full_name, role, status) values
    (v_s, v_a1, 'sr-1@pilot-test.invalid', 'Race One', 'staff', 'active'),
    (v_s, v_a2, 'sr-2@pilot-test.invalid', 'Race Two', 'staff', 'active');
  insert into public.events (school_id, title, credit_rule, fixed_hours, drop_in, created_by)
  values (v_s, 'Race Night', 'fixed', 2, false, v_t) returning id into v_e;
  insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity, role_name, audience, pay)
  values (v_e, v_s, d, d + interval '2 hours', 1, 'Gate', 'staff', 'paid') returning id into v_sh;
  insert into public.staffrace_fx values ('school', v_s), ('a0', v_a0), ('a1', v_a1), ('a2', v_a2), ('shift', v_sh);
end $$;

create function pg_temp.fx(p_k text) returns uuid language sql stable as $$
  select v from public.staffrace_fx where k = p_k $$;

create function pg_temp.as_conn(p_conn text, p_k text) returns void language plpgsql as $$
begin
  perform extensions.dblink_exec(p_conn, 'begin');
  perform extensions.dblink_exec(p_conn, format('set local request.jwt.claims = %L', json_build_object('sub', pg_temp.fx(p_k))::text));
  perform extensions.dblink_exec(p_conn, 'set local role authenticated');
end $$;

select extensions.dblink_connect('a', current_setting('race.conn'));
select extensions.dblink_connect('b', current_setting('race.conn'));
-- a claims the last slot and holds the shift lock; b claims the same slot and must wait, then land on the waitlist.
select pg_temp.as_conn('a', 'a1');
select * from extensions.dblink('a', format('select (public.sign_up(%L)).slot', pg_temp.fx('shift'))) t(x text);
select pg_temp.as_conn('b', 'a2');
select extensions.dblink_send_query('b', format('select (public.sign_up(%L)).slot', pg_temp.fx('shift')));
select pg_sleep(1);
create temp table staffrace_out as select extensions.dblink_is_busy('b') as b_waited;
select extensions.dblink_exec('a', 'commit');
alter table staffrace_out add column b_slot text;
update staffrace_out set b_slot = (select x from extensions.dblink_get_result('b', false) t(x text));
select * from extensions.dblink_get_result('b', false) t(x text);
select extensions.dblink_exec('b', 'commit');
select extensions.dblink_disconnect('a');
select extensions.dblink_disconnect('b');
alter table staffrace_out add column slots text;
update staffrace_out set slots = (select string_agg(slot, ',' order by seq) from public.signups
                                   where shift_id = pg_temp.fx('shift') and state = 'active');

\o
\set QUIET off
select b_waited = 1 as b_waited_on_lock, b_slot as second_claim, slots as last_slot_race from staffrace_out;
do $$
begin
  if not (select b_waited = 1 and b_slot = 'waitlist' and slots = 'confirmed,waitlist' from staffrace_out) then
    raise exception 'staff_home race: failed';
  end if;
end $$;

\set QUIET on
\o /dev/null
delete from public.signups where shift_id = pg_temp.fx('shift');
delete from public.shifts where school_id = pg_temp.fx('school');
delete from public.events where school_id = pg_temp.fx('school');
delete from public.people where school_id = pg_temp.fx('school');
delete from auth.users where id in (pg_temp.fx('a0'), pg_temp.fx('a1'), pg_temp.fx('a2'));
delete from public.schools where id = pg_temp.fx('school');
drop table public.staffrace_fx;
