-- Two students race for the last spot (ADR 0004: capacity is enforced by Postgres), plus the writes the
-- student Shifts screen makes: idempotent sign up, drop, re-sign with a fresh request id, waitlist place.
-- Scratch database only (CI's container, password pw): the race needs two real connections, so it opens them
-- with dblink back to the address this session reached (loopback is trust auth, which dblink refuses), commits
-- its own fixtures and deletes them again. Override the connection with -v race_conn=...
--   PGPORT=54499 psql -U postgres -f supabase/tests/signup_race.sql
-- Addresses end in @race-test.invalid. Any failed assertion ends the script with an error after the summary.

\set ON_ERROR_STOP on
\set QUIET on
\if :{?race_conn}
\else
\set race_conn ''
\endif
\o /dev/null

create temp table res (n serial primary key, name text not null, ok boolean not null);
create temp table fx (k text primary key, v uuid not null);
grant all on res, fx to public;
grant all on sequence res_n_seq to public;
create temp table had_dblink as select exists (select 1 from pg_extension where extname = 'dblink') as v;
create extension if not exists dblink with schema extensions;

create function pg_temp.ck(p_name text, p_ok boolean, p_detail text default null) returns void
language plpgsql as $$
begin
  insert into res (name, ok) values (p_name, coalesce(p_ok, false));
  if not coalesce(p_ok, false) then raise warning 'FAIL: % %', p_name, coalesce('[' || p_detail || ']', ''); end if;
end $$;

create function pg_temp.f(p_key text) returns uuid language sql as $$ select v from fx where k = p_key $$;

-- The statements that make a dblink connection act as that student, the way PostgREST does.
create function pg_temp.act_as(p_conn text, p_auth uuid) returns void language plpgsql as $$
begin
  perform extensions.dblink_exec(p_conn, format('set request.jwt.claims = %L',
    json_build_object('sub', p_auth, 'role', 'authenticated')::text));
  perform extensions.dblink_exec(p_conn, 'set role authenticated');
end $$;

-- ===================================================================== fixtures (committed)

do $$
declare v_sch uuid; v_ev uuid; v_sh uuid; v_tag text := '-' || extract(epoch from clock_timestamp())::bigint || '@race-test.invalid';
begin
  insert into public.schools (slug, name, timezone) values ('race' || substr(md5(v_tag), 1, 8), 'Race test', 'America/Los_Angeles') returning id into v_sch;
  insert into public.events (school_id, title, location) values (v_sch, 'Race test event', 'Gym') returning id into v_ev;
  -- Two seats; the first student takes one so the race is for the last spot.
  insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity)
    values (v_ev, v_sch, now() + interval '7 days', now() + interval '7 days 2 hours', 2) returning id into v_sh;
  insert into fx values ('school', v_sch), ('event', v_ev), ('shift', v_sh);
  -- A second shift overlapping the first, for the overlap refusal.
  insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity)
    values (v_ev, v_sch, now() + interval '7 days 1 hour', now() + interval '7 days 3 hours', 5) returning id into v_sh;
  insert into fx values ('clash', v_sh);
  for i in 0..2 loop
    insert into fx values ('auth' || i, gen_random_uuid());
    insert into auth.users (id, aud, role, email) values (pg_temp.f('auth' || i), 'authenticated', 'authenticated', 'racer' || i || v_tag);
    insert into public.people (school_id, auth_user_id, email, full_name, role, status, grade)
      values (v_sch, pg_temp.f('auth' || i), 'racer' || i || v_tag, 'Racer ' || i, 'student', 'active', 10)
      returning id into v_ev;
    insert into fx values ('person' || i, v_ev);
  end loop;
end $$;

-- ===================================================================== the race, over two real connections

create temp table race (k text primary key, v text);
select set_config('race.conn', coalesce(nullif(:'race_conn', ''),
  format('host=%s port=%s dbname=postgres user=postgres password=pw', host(inet_server_addr()), inet_server_port())), false);

do $$
declare
  v_conn text := current_setting('race.conn');
  v_pid int;
  v_waits boolean := false;
  v_slot text;
begin
  perform extensions.dblink_connect('race_a', v_conn);
  perform extensions.dblink_connect('race_b', v_conn);

  -- Racer 0 takes the first seat, committed.
  perform pg_temp.act_as('race_a', pg_temp.f('auth0'));
  select slot into v_slot from extensions.dblink('race_a', format('select slot from public.sign_up(%L)', pg_temp.f('shift'))) as t(slot text);
  insert into race values ('first', v_slot);
  perform extensions.dblink_exec('race_a', 'reset role');

  -- Racer 1 opens a transaction and signs up: it holds the shift row lock and the last seat, uncommitted.
  perform pg_temp.act_as('race_a', pg_temp.f('auth1'));
  perform extensions.dblink_exec('race_a', 'begin');
  select slot into v_slot from extensions.dblink('race_a', format('select slot from public.sign_up(%L)', pg_temp.f('shift'))) as t(slot text);
  insert into race values ('a', v_slot);

  -- Racer 2 asks for the same shift at the same moment, and must wait on that lock instead of reading a stale count.
  perform pg_temp.act_as('race_b', pg_temp.f('auth2'));
  select pid into v_pid from extensions.dblink('race_b', 'select pg_backend_pid()') as t(pid int);
  perform extensions.dblink_send_query('race_b', format('select slot from public.sign_up(%L)', pg_temp.f('shift')));
  for i in 1..50 loop
    select exists (select 1 from pg_stat_activity where pid = v_pid and wait_event_type = 'Lock') into v_waits;
    exit when v_waits;
    perform pg_sleep(0.1);
  end loop;
  insert into race values ('b_waited', v_waits::text);

  perform extensions.dblink_exec('race_a', 'commit');
  select slot into v_slot from extensions.dblink_get_result('race_b') as t(slot text);
  insert into race values ('b', v_slot);
  perform * from extensions.dblink_get_result('race_b') as t(slot text);

  perform extensions.dblink_disconnect('race_a');
  perform extensions.dblink_disconnect('race_b');
exception when others then
  insert into race values ('error', sqlerrm) on conflict (k) do update set v = excluded.v;
  begin perform extensions.dblink_disconnect('race_a'); exception when others then null; end;
  begin perform extensions.dblink_disconnect('race_b'); exception when others then null; end;
end $$;

select pg_temp.ck('race ran without an error', not exists (select 1 from race where k = 'error'), (select v from race where k = 'error'));
select pg_temp.ck('first racer is confirmed', (select v from race where k = 'first') = 'confirmed');
select pg_temp.ck('the loser waited on the shift lock', (select v from race where k = 'b_waited') = 'true');
select pg_temp.ck('racer holding the lock gets the last spot', (select v from race where k = 'a') = 'confirmed', (select v from race where k = 'a'));
select pg_temp.ck('racer who waited is waitlisted', (select v from race where k = 'b') = 'waitlist', (select v from race where k = 'b'));
select pg_temp.ck('shift counts match: 2 confirmed, 1 waiting',
  (select confirmed_count = 2 and waitlist_count = 1 from public.shifts where id = pg_temp.f('shift')));
select pg_temp.ck('never more confirmed than capacity',
  (select count(*) from public.signups where shift_id = pg_temp.f('shift') and state = 'active' and slot = 'confirmed') = 2);

-- ===================================================================== the student screen's writes, one session

select set_config('request.jwt.claims', json_build_object('sub', pg_temp.f('auth2'), 'role', 'authenticated')::text, false);
set role authenticated;
select pg_temp.ck('waitlisted student sees their place: 1st',
  (select place from public.my_waitlist_positions() where signup_id =
     (select id from public.signups where person_id = pg_temp.f('person2') and state = 'active')) = 1);
reset role;

-- Racer 1 holds the race shift, so the overlapping shift is refused with the overlap code.
do $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.f('auth1'), 'role', 'authenticated')::text, false);
  set local role authenticated;
  perform public.sign_up(pg_temp.f('clash'), gen_random_uuid());
  perform pg_temp.ck('overlap refused', false, 'no error');
exception when others then
  reset role;
  perform pg_temp.ck('overlap refused with code overlap', sqlerrm = 'overlap', sqlerrm);
end $$;

-- Racer 1 drops: the seat goes to racer 2, and counts follow.
create temp table drop_row as select null::uuid as signup_id, null::text as state;
grant all on drop_row to authenticated;
select set_config('request.jwt.claims', json_build_object('sub', pg_temp.f('auth1'), 'role', 'authenticated')::text, false);
set role authenticated;
insert into drop_row select g.id, (public.cancel_signup(g.id)).state from public.signups g
  where g.person_id = pg_temp.f('person1') and g.state = 'active';
reset role;
select pg_temp.ck('drop marks the signup cancelled', (select state from drop_row where signup_id is not null) = 'cancelled');
select pg_temp.ck('drop promotes the first waitlisted student',
  (select slot from public.signups where person_id = pg_temp.f('person2') and shift_id = pg_temp.f('shift') and state = 'active') = 'confirmed');
select pg_temp.ck('after the drop: 2 confirmed, 0 waiting',
  (select confirmed_count = 2 and waitlist_count = 0 from public.shifts where id = pg_temp.f('shift')));

-- Undo of a drop re-signs with a fresh request id; reusing the old one returns the cancelled row (why the client never does).
select set_config('request.jwt.claims', json_build_object('sub', pg_temp.f('auth1'), 'role', 'authenticated')::text, false);
set role authenticated;
create temp table again (reused text, id1 uuid, id2 uuid, slot text, state text);
grant all on again to authenticated;
insert into again (reused)
  select (public.sign_up(pg_temp.f('shift'), (select request_id from public.signups where id = (select signup_id from drop_row where signup_id is not null)))).state;
select set_config('race.req', gen_random_uuid()::text, false);
update again set (id1, slot, state) = (select (r).id, (r).slot, (r).state from (select public.sign_up(pg_temp.f('shift'), current_setting('race.req')::uuid) as r) x);
update again set id2 = (public.sign_up(pg_temp.f('shift'), current_setting('race.req')::uuid)).id;
select pg_temp.ck('reused request id returns the cancelled row, inserts nothing', (select reused from again) = 'cancelled');
select pg_temp.ck('fresh request id re-signs: the shift is full now, so waitlist', (select slot from again) = 'waitlist' and (select state from again) = 'active');
select pg_temp.ck('double tap: the same request id returns the same signup', (select id1 = id2 from again));
select pg_temp.ck('one active signup for them on the shift',
  (select count(*) from public.signups where person_id = pg_temp.f('person1') and shift_id = pg_temp.f('shift') and state = 'active') = 1);
select pg_temp.ck('their place is 1st', (select place from public.my_waitlist_positions() limit 1) = 1);
reset role;

-- ===================================================================== cleanup and summary

delete from public.outbound_messages where school_id = pg_temp.f('school');
delete from public.signups where shift_id in (select id from public.shifts where school_id = pg_temp.f('school'));
delete from public.shifts where school_id = pg_temp.f('school');
delete from public.events where school_id = pg_temp.f('school');
delete from public.people where school_id = pg_temp.f('school');
delete from auth.users where id in (select v from fx where k like 'auth%');
delete from public.schools where id = pg_temp.f('school');
select pg_temp.ck('cleanup left nothing', not exists (select 1 from public.schools where id = pg_temp.f('school')));
do $$ begin if not (select v from had_dblink) then drop extension if exists dblink; end if; end $$;

\o
do $$
declare v_bad int; v_all int;
begin
  select count(*) filter (where not ok), count(*) into v_bad, v_all from res;
  if v_bad > 0 then raise exception 'signup_race: % of % checks failed', v_bad, v_all; end if;
  raise notice 'signup_race: % checks ok', v_all;
end $$;
select 'signup_race: ok' as result;
