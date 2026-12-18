-- Kiosk migrations re-run cleanly, and a teacher accepting a leave time never overwrites a checkout proposal
-- applied at the same moment. The race needs committed rows and two real connections (dblink), so this file
-- is for a scratch database only (run-sql.sh); it deletes what it made. Needs PGPASSWORD for dblink.

\set ON_ERROR_STOP on
\set QUIET on
\o /dev/null

-- ===================================================================== both kiosk migrations are idempotent

begin;
\i supabase/migrations/20261227100000_kiosk.sql
\i supabase/migrations/20261227100000_kiosk.sql
\i supabase/migrations/20261229100000_kiosk_after_texts.sql
\i supabase/migrations/20261229100000_kiosk_after_texts.sql
rollback;

-- ===================================================================== accept_leave_time vs decide_checkout_proposal

\getenv pw PGPASSWORD
create extension if not exists dblink schema extensions;
-- The container's own address, not loopback: loopback is trust, and dblink insists on a password being used.
select set_config('race.conn', format('host=%s port=%s dbname=postgres user=postgres password=%s',
  host(inet_server_addr()), inet_server_port(), :'pw'), false);

create table public.race_fx (k text primary key, v uuid not null);

do $$
declare
  tz constant text := 'America/Los_Angeles';
  v_s uuid; v_ta uuid := gen_random_uuid(); v_sa uuid := gen_random_uuid(); v_t uuid; v_p uuid;
  v_e uuid; v_sh uuid; v_g uuid; v_se uuid; v_cp uuid; v_start timestamptz := now() - interval '3 hours';
begin
  insert into public.schools (slug, name, timezone) values ('race-' || substr(md5(random()::text), 1, 10), 'Race', tz)
  returning id into v_s;
  insert into public.terms (school_id, name, starts_on, ends_on)
  values (v_s, 'Spring', (now() at time zone tz)::date - 7, (now() at time zone tz)::date + 120);
  insert into auth.users (id, aud, role, email) values
    (v_ta, 'authenticated', 'authenticated', 'race-t@race-test.invalid'),
    (v_sa, 'authenticated', 'authenticated', 'race-s@race-test.invalid');
  insert into public.people (school_id, auth_user_id, email, full_name, role, status, is_admin)
  values (v_s, v_ta, 'race-t@race-test.invalid', 'Race Teacher', 'staff', 'active', true) returning id into v_t;
  insert into public.people (school_id, auth_user_id, email, full_name, role, status, grade)
  values (v_s, v_sa, 'race-s@race-test.invalid', 'Race Student', 'student', 'active', 10) returning id into v_p;
  insert into public.events (school_id, title, credit_rule, fixed_hours, drop_in, created_by)
  values (v_s, 'Race', 'actual', 2, false, v_t) returning id into v_e;
  insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity)
  values (v_e, v_s, v_start, v_start + interval '2 hours', 10) returning id into v_sh;
  insert into public.signups (shift_id, person_id, slot) values (v_sh, v_p, 'confirmed') returning id into v_g;
  insert into public.sessions (signup_id, shift_id, person_id, checked_in_at, checked_out_at, auto_closed,
                               claimed_out_at, method)
  values (v_g, v_sh, v_p, v_start + interval '10 minutes', v_start + interval '10 minutes', true,
          v_start + interval '70 minutes', 'device_code') returning id into v_se;
  insert into public.checkout_proposals (school_id, session_id, signup_id, person_id, leave_at, reply)
  values (v_s, v_se, v_g, v_p, v_start + interval '55 minutes', 'left at 10:45') returning id into v_cp;
  insert into public.race_fx values ('school', v_s), ('ta', v_ta), ('sa', v_sa), ('session', v_se), ('cp', v_cp);
end $$;

create function pg_temp.fx(p_k text) returns uuid language sql stable as $$
  select v from public.race_fx where k = p_k $$;

create function pg_temp.as_teacher(p_conn text) returns void language plpgsql as $$
begin
  perform extensions.dblink_exec(p_conn, 'begin');
  perform extensions.dblink_exec(p_conn, format('set local request.jwt.claims = %L',
    json_build_object('sub', pg_temp.fx('ta'))::text));
  perform extensions.dblink_exec(p_conn, 'set local role authenticated');
end $$;

select extensions.dblink_connect('a', current_setting('race.conn'));
select extensions.dblink_connect('b', current_setting('race.conn'));

-- a applies the proposal and holds the row lock; b accepts the leave time and must wait for it.
select pg_temp.as_teacher('a');
select * from extensions.dblink('a', format('select public.decide_checkout_proposal(%L, true)::text', pg_temp.fx('cp'))) t(x text);
select pg_temp.as_teacher('b');
select extensions.dblink_send_query('b', format('select public.accept_leave_time(%L)::text', pg_temp.fx('session')));
select pg_sleep(1);
create temp table race_out as select extensions.dblink_is_busy('b') as b_waited;
select extensions.dblink_exec('a', 'commit');
select * from extensions.dblink_get_result('b', false) t(x text);
select * from extensions.dblink_get_result('b', false) t(x text);
alter table race_out add column b_error text;
update race_out set b_error = extensions.dblink_error_message('b');
select extensions.dblink_exec('b', 'commit');
select extensions.dblink_disconnect('a');
select extensions.dblink_disconnect('b');

alter table race_out add column leave_ok boolean;
update race_out set leave_ok = (
  select se.checked_out_at = cp.leave_at and not se.auto_closed
    from public.sessions se join public.checkout_proposals cp on cp.session_id = se.id
   where se.id = pg_temp.fx('session'));

\o
\set QUIET off
select b_waited = 1 as accept_waited_on_apply, b_error like '%no_leave_time%' as accept_refused, leave_ok as applied_leave_time_stands
  from race_out;
do $$
begin
  if not (select b_waited = 1 and coalesce(b_error like '%no_leave_time%', false) and coalesce(leave_ok, false) from race_out) then
    raise exception 'kiosk_rerun_race: failed';
  end if;
end $$;

\set QUIET on
\o /dev/null
-- clean up what this file committed (after a failure it waits for the next scratch reset)
delete from public.checkout_proposals where school_id = pg_temp.fx('school');
delete from public.sessions where id = pg_temp.fx('session');
delete from public.signups where person_id in (select id from public.people where school_id = pg_temp.fx('school'));
delete from public.shifts where school_id = pg_temp.fx('school');
delete from public.events where school_id = pg_temp.fx('school');
delete from public.people where school_id = pg_temp.fx('school');
delete from auth.users where id in (pg_temp.fx('ta'), pg_temp.fx('sa'));
delete from public.schools where id = pg_temp.fx('school');
drop table public.race_fx;
