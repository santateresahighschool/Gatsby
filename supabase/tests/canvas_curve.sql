-- Curve and confirmed-batch backend test (migration 20261223100000).
-- Builds a synthetic school of 96 students (median 22.0 h, three zeros, two outliers, mean about 25.5)
-- and checks the curve, the freeze, overrides, transfers and every batch rule. Nothing calls Canvas: a
-- temp table plays Canvas and a helper plays the worker. Always rolls back. Run as the postgres role:
--   psql -f supabase/tests/canvas_curve.sql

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

-- Preview and confirm are service-role only; the server checks is_teacher() first. as_svc switches to that
-- role for one call and as_back returns to whoever the test was acting as.
create temp table prev_role (r text);
grant all on prev_role to public;
create function pg_temp.as_svc() returns void language plpgsql as $$
begin
  delete from prev_role; insert into prev_role values (current_user);
  reset role; set local role service_role;
end $$;
create function pg_temp.as_back() returns void language plpgsql as $$
declare v text;
begin
  select r into v from prev_role; reset role;
  if v is not null and v <> 'postgres' then execute 'set local role ' || quote_ident(v); end if;
end $$;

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


-- ===================================================================== fixtures

create function pg_temp.mkp(p_key text, p_school uuid, p_role text, p_status text default 'active') returns void language plpgsql as $$
declare v_auth uuid := gen_random_uuid(); v_id uuid;
begin
  insert into auth.users (id, aud, role, email) values (v_auth, 'authenticated', 'authenticated', p_key || '@curve-test.invalid');
  insert into public.people (school_id, auth_user_id, email, full_name, role, status, grade)
  values (p_school, v_auth, p_key || '@curve-test.invalid', 'Curve ' || upper(p_key), p_role, p_status,
          case when p_role = 'student' then 10 end)
  returning id into v_id;
  perform pg_temp.put(p_key, v_id);
  perform pg_temp.put('a_' || p_key, v_auth);
end $$;

-- A stand-in for Canvas: one row per linked student, blank score is null.
create temp table cv (cu bigint primary key, score numeric, excused boolean not null default false);
grant all on cv to public;

create function pg_temp.cvj() returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('canvas_user_id', cu, 'score', score, 'excused', excused)), '[]') from cv
$$;

-- The worker: claim what is due, write it into the fake Canvas, re-read, report. Returns how many it wrote.
create function pg_temp.work(p_batch uuid) returns integer language plpgsql as $$
declare r record; n integer := 0;
begin
  reset role;
  for r in select * from public.claim_canvas_pushes(1000) loop
    update cv set score = r.score, excused = r.excused where cu = r.canvas_user_id;
    n := n + 1;
  end loop;
  perform public.finish_canvas_batch(p_batch, (
    select coalesce(jsonb_agg(jsonb_build_object('push_id', pu.id, 'score', c.score, 'excused', c.excused)), '[]')
      from public.canvas_pushes pu join public.canvas_links cl on cl.person_id = pu.person_id
      join cv c on c.cu = cl.canvas_user_id where pu.batch_id = p_batch));
  return n;
end $$;

-- Moves the school clock so that now is the given local hour.
create function pg_temp.at_hour(p_hour integer) returns void language plpgsql as $$
begin
  update public.schools set timezone = 'Etc/GMT' || to_char(((extract(hour from now() at time zone 'UTC')::integer - p_hour + 12 + 24) % 24) - 12, 'FMSG99')
   where id = pg_temp.f('T');
end $$;

create function pg_temp.gj(p_key text, p_path text) returns text language sql stable as $$
  select pg_temp.getj(p_key) #>> string_to_array(p_path, ',')
$$;

do $$
declare
  v_today date := (now() at time zone 'America/Los_Angeles')::date;
  v_t uuid; v_id uuid; i integer;
  h numeric[] := array[40.25,7.0,40.5,14.5,3.5,25.5,7.0,38.5,21.5,5.0,43.5,41.0,13.25,6.75,16.75,30.25,15.75,22.0,43.75,43.25,32.25,3.25,20.75,35.5,44.5,15.25,7.0,7.5,25.0,8.5,13.75,44.0,13.0,21.0,11.75,27.25,0,5.5,142.0,39.25,22.75,39.0,22.0,21.0,31.5,6.0,36.5,29.5,26.25,34.0,30.5,29.75,30.0,8.5,19.25,19.25,17.0,0,14.75,22.75,5.5,22.5,36.25,42.25,17.25,24.25,8.25,3.0,41.25,154.5,19.75,28.75,20.25,20.75,0,23.0,18.0,43.0,20.25,18.0,40.0,37.25,11.75,22.25,43.75,27.5,20.0,29.25,16.0,23.75,23.5,22.0,34.5,39.75,20.75,9.75];
begin
  insert into public.schools (slug, name, timezone)
  values ('curve-test-' || substr(md5(random()::text), 1, 10), 'Curve Test School', 'America/Los_Angeles') returning id into v_t;
  perform pg_temp.put('T', v_t);
  insert into public.terms (school_id, name, starts_on, ends_on) values (v_t, 'Spring', v_today - 100, v_today + 80) returning id into v_id;
  perform pg_temp.put('term', v_id);
  perform pg_temp.mkp('t1', v_t, 'staff');
  update public.people set is_admin = true where id = pg_temp.f('t1');
  perform pg_temp.mkp('x1', v_t, 'student', 'disabled');
  perform pg_temp.mkp('late', v_t, 'student');
  perform pg_temp.mkp('gone', v_t, 'student');
  for i in 1..96 loop
    perform pg_temp.mkp('c' || i, v_t, 'student');
    if h[i] > 0 then
      insert into public.hours_entries (school_id, person_id, kind, hours, reason, created_by)
      values (v_t, pg_temp.f('c' || i), 'manual', h[i], 'seed', pg_temp.f('t1'));
    end if;
  end loop;
  -- hours that must never count: a disabled student and a teacher
  insert into public.hours_entries (school_id, person_id, kind, hours, reason, created_by)
  values (v_t, pg_temp.f('x1'), 'manual', 500, 'seed', pg_temp.f('t1')),
         (v_t, pg_temp.f('t1'), 'manual', 400, 'seed', pg_temp.f('t1'));
end $$;

-- ===================================================================== setup

select pg_temp.at_hour(12);
select pg_temp.as_('t1');
select pg_temp.putq('cva', $q$select id from public.plan_canvas_assignment({term}, 9990001, 'Curve Test Hours')$q$);
select pg_temp.back();
select pg_temp.errs('curve 1240350 is never writable', $q$select public.mark_canvas_assignment_created({cva}, 1240350)$q$, 'new row for relation "canvas_assignments" violates check constraint "canvas_never_s1"');
select pg_temp.errs('curve mark created', $q$select public.mark_canvas_assignment_created({cva}, 777001)$q$, null);
do $$
declare i integer;
begin
  for i in 1..96 loop
    perform public.link_canvas_user(pg_temp.f('c' || i), 900000 + i, 'sis_id', (select (starts_on + 1)::timestamptz from public.terms where id = pg_temp.f('term')));
    insert into cv (cu) values (900000 + i);
  end loop;
  perform public.link_canvas_user(pg_temp.f('x1'), 900500, 'sis_id', (select (starts_on + 1)::timestamptz from public.terms where id = pg_temp.f('term')));
  insert into cv (cu) values (900500);
end $$;
select public.canvas_resync();

-- ===================================================================== the curve

select pg_temp.as_('t1');
select pg_temp.eq('curve median of 96 students is 22', $q$select (public.curve_state({cva}) ->> 'median') || '/' || (public.curve_state({cva}) ->> 'members')$q$, '22/96');
select pg_temp.eq('curve target is the live median, source live', $q$select (public.curve_target({cva}))::text || '/' || (public.curve_state({cva}) ->> 'source')$q$, '22.00/live');
select pg_temp.eq('curve points 10 of 16 is 13', $q$select public.curve_points(10, 16)::text$q$, '13');
select pg_temp.eq('curve points 21.75 of 22 is 19', $q$select public.curve_points(21.75, 22)::text$q$, '19');
select pg_temp.eq('curve points 22 of 22 is 20', $q$select public.curve_points(22, 22)::text$q$, '20');
select pg_temp.t('curve every student scores the python curve (zeros blank)',
  $q$select bool_and(public.curve_score((select v from fx where k = 'c' || e.n), {cva}) is not distinct from e.s)
        from unnest(array[20,6,20,13,3,20,6,20,19,5,20,20,12,6,15,20,14,20,20,20,20,3,19,20,20,14,6,7,20,8,13,20,12,19,11,20,null,5,20,20,20,20,20,19,20,5,20,20,20,20,20,20,20,8,18,18,15,null,13,20,5,20,20,20,16,20,8,3,20,20,18,20,18,19,null,20,16,20,18,16,20,20,11,20,20,20,18,20,15,20,20,20,20,20,19,9]::numeric[]) with ordinality as e(s, n)$q$);
select pg_temp.t('curve disabled student and teacher do not move the median or score', $q$select public.curve_score({x1}, {cva}) is null and public.curve_score({t1}, {cva}) is null$q$);
select pg_temp.as_('c1');
select pg_temp.errs('curve student cannot read the curve', $q$select public.curve_state({cva})$q$, 'not_a_teacher');
select pg_temp.as_('t1');
select pg_temp.back();
update public.canvas_assignments set target_ceiling = 20 where id = pg_temp.f('cva');
select pg_temp.as_('t1');
select pg_temp.eq('curve ceiling clamps the target', $q$select (public.curve_target({cva}))::text$q$, '20.00');
select pg_temp.back();
update public.canvas_assignments set target_ceiling = 30, target_floor = 24 where id = pg_temp.f('cva');
select pg_temp.as_('t1');
select pg_temp.eq('curve floor clamps the target', $q$select (public.curve_target({cva}))::text$q$, '24.00');
select pg_temp.back();
update public.canvas_assignments set target_floor = 15 where id = pg_temp.f('cva');
select pg_temp.as_('t1');

-- ===================================================================== transfers and students who left

select pg_temp.back();
select public.link_canvas_user(pg_temp.f('late'), 910001, 'email', (select (ends_on - 80)::timestamptz from public.terms where id = pg_temp.f('term')));
insert into cv (cu) values (910001);
select public.link_canvas_user(pg_temp.f('gone'), 910002, 'email', (select (starts_on + 1)::timestamptz from public.terms where id = pg_temp.f('term')));
insert into cv (cu) values (910002);
insert into public.hours_entries (school_id, person_id, kind, hours, reason, created_by)
values (pg_temp.f('T'), pg_temp.f('late'), 'manual', 12, 'seed', pg_temp.f('t1')), (pg_temp.f('T'), pg_temp.f('gone'), 'manual', 90, 'seed', pg_temp.f('t1'));
select public.set_canvas_left(pg_temp.f('gone'), true);
select pg_temp.as_('t1');
select pg_temp.eq('transfer and left-course students stay out of the median', $q$select (public.curve_state({cva}) ->> 'members') || '/' || (public.curve_state({cva}) ->> 'median')$q$, '96/22');
select pg_temp.back();
select pg_temp.t('transfer target is shorter than the class target but not under half', $q$select (select personal_target from public._curve_score({late}, {cva})) < 22 and (select personal_target from public._curve_score({late}, {cva})) >= 11$q$);
select pg_temp.as_('t1');
select pg_temp.eq('left-course student has no push', $q$select count(*)::text from public.canvas_pushes where person_id = {gone} and status in ('queued', 'sending')$q$, '0');

-- ===================================================================== overrides

select pg_temp.errs('override empty reason', $q$select public.set_canvas_override({cva}, {c2}, 'excused', null, '  ')$q$, 'reason_required');
select pg_temp.errs('override score above the points', $q$select public.set_canvas_override({cva}, {c2}, 'fixed', 21, 'x')$q$, 'score_out_of_range');
select pg_temp.errs('override fixed', $q$select public.set_canvas_override({cva}, {c3}, 'fixed', 17, 'medical')$q$, null);
select pg_temp.errs('override excused', $q$select public.set_canvas_override({cva}, {c2}, 'excused', null, 'injury')$q$, null);
select pg_temp.eq('fixed override wins over the curve', $q$select public.curve_score({c3}, {cva})::text$q$, '17.00');
select pg_temp.back();
select pg_temp.t('excused override has no score and is flagged', $q$select (select score from public._curve_score({c2}, {cva})) is null and (select excused from public._curve_score({c2}, {cva}))$q$);
select pg_temp.as_('c1');
select pg_temp.errs('override student denied', $q$select public.set_canvas_override({cva}, {c2}, 'excused', null, 'x')$q$, 'not_a_teacher');

-- ===================================================================== batch one: everything, blank to a score

select pg_temp.putq('b1', $q$select gen_random_uuid()$q$);
select pg_temp.as_('t1');
select pg_temp.as_svc();
select pg_temp.runj('P1', $q$select public.preview_canvas_batch({t1}, {b1}, {cva}, pg_temp.cvj())::text$q$);
select pg_temp.as_back();
select pg_temp.eq('preview pushes every change, leaves zeros alone and sets the left student aside',
  $q$select (pg_temp.getj('P1') -> 'counts' ->> 'new') || '/' || (pg_temp.getj('P1') -> 'counts' ->> 'left') || '/' || (pg_temp.getj('P1') -> 'counts' ->> 'unchanged')$q$, '94/1/3');
select pg_temp.eq('preview counts the transfer as new', $q$select (select count(*)::text from jsonb_array_elements(pg_temp.getj('P1') -> 'rows') r where r ->> 'person_id' = {late}::text and r ->> 'grp' = 'new')$q$, '1');
select pg_temp.t('preview rows carry the override kind and a transfer target', $q$select exists (select 1 from jsonb_array_elements(pg_temp.getj('P1') -> 'rows') r where r ->> 'person_id' = {c3}::text and r ->> 'override' = 'fixed')
  and exists (select 1 from jsonb_array_elements(pg_temp.getj('P1') -> 'rows') r where r ->> 'person_id' = {late}::text and (r ->> 'personal_target') is not null)$q$);
select pg_temp.as_svc();
select pg_temp.runj('P1b', $q$select public.preview_canvas_batch({t1}, {b1}, {cva}, '[]')::text$q$);
select pg_temp.as_back();
select pg_temp.eq('same batch id returns the stored preview', $q$select (pg_temp.getj('P1b') -> 'counts' ->> 'new')$q$, '94');
select pg_temp.back();
select pg_temp.t('claim returns nothing before confirm', $q$select count(*) = 0 from public.claim_canvas_pushes(1000) where canvas_course_id = 9990001$q$);
select pg_temp.as_('c1');
select pg_temp.as_svc();
select pg_temp.errs('student cannot confirm', $q$select public.confirm_canvas_batch({c1}, {b1}, pg_temp.cvj())$q$, 'not_a_teacher');
select pg_temp.as_back();
select pg_temp.as_('t1');
select pg_temp.errl('a teacher session cannot call confirm with its own Canvas data', $q$select public.confirm_canvas_batch({t1}, {b1}, pg_temp.cvj())$q$, 'permission denied%');
select pg_temp.errl('a teacher session cannot call preview with fabricated Canvas data', $q$select public.preview_canvas_batch({t1}, {b1}, {cva}, '[]')$q$, 'permission denied%');
select pg_temp.as_('t1');
-- a preview that waited too long
select pg_temp.back();
update public.canvas_push_batches set created_at = now() - interval '11 minutes' where id = pg_temp.f('b1');
select pg_temp.as_('t1');
select pg_temp.as_svc();
select pg_temp.errs('confirm refuses a stale preview', $q$select public.confirm_canvas_batch({t1}, {b1}, pg_temp.cvj())$q$, 'preview_stale');
select pg_temp.as_back();
select pg_temp.back();
update public.canvas_push_batches set created_at = now() where id = pg_temp.f('b1');
select pg_temp.as_('t1');
-- Canvas moved under the teacher
update cv set score = 3 where cu = 900002;
select pg_temp.as_svc();
select pg_temp.errs('confirm refuses when Canvas changed', $q$select public.confirm_canvas_batch({t1}, {b1}, pg_temp.cvj())$q$, 'canvas_changed');
select pg_temp.as_back();
update cv set score = null where cu = 900002;
-- outside 7 a.m. to 9 p.m. the batch is held until the next 7 a.m.
select pg_temp.back();
select pg_temp.at_hour(3);
select pg_temp.as_('t1');
select pg_temp.as_svc();
select pg_temp.errs('confirm at 3 a.m.', $q$select public.confirm_canvas_batch({t1}, {b1}, pg_temp.cvj())$q$, null);
select pg_temp.as_back();
select pg_temp.back();
select pg_temp.t('send time is the next 7 a.m., hours away', $q$select send_after > now() + interval '3 hours' and send_after <= now() + interval '5 hours' from public.canvas_push_batches where id = {b1}$q$);
select pg_temp.t('nothing is claimed before the send time', $q$select count(*) = 0 from public.claim_canvas_pushes(1000)$q$);
update public.canvas_push_batches set send_after = now() where id = pg_temp.f('b1');
select pg_temp.t('nothing is claimed outside the window even when due', $q$select count(*) = 0 from public.claim_canvas_pushes(1000)$q$);
select pg_temp.at_hour(21);
select pg_temp.t('nothing is claimed at 9 p.m.', $q$select count(*) = 0 from public.claim_canvas_pushes(1000)$q$);
select pg_temp.at_hour(12);
select pg_temp.t('nothing is claimed while Canvas sync is off', $q$select count(*) = 0 from public.claim_canvas_pushes(1000)$q$);
update public.schools set settings = settings || '{"feature.canvas_sync": true}' where id = pg_temp.f('T');
-- a second batch cannot start while one is sending
select pg_temp.putq('b1x', $q$select gen_random_uuid()$q$);
select pg_temp.as_('t1');
select pg_temp.as_svc();
select pg_temp.runj('P1x', $q$select public.preview_canvas_batch({t1}, {b1x}, {cva}, pg_temp.cvj())::text$q$);
select pg_temp.as_back();
select pg_temp.as_svc();
select pg_temp.errs('second batch waits while one is in flight', $q$select public.confirm_canvas_batch({t1}, {b1x}, pg_temp.cvj())$q$, 'batch_in_flight');
select pg_temp.as_back();
select pg_temp.eq('send window holds the batch as sending', $q$select status from public.canvas_push_batches where id = {b1}$q$, 'sending');
select pg_temp.eq('worker writes every pushed score', $q$select pg_temp.work({b1})::text$q$, '94');
select pg_temp.eq('batch one is done', $q$select status || '/' || (counts ->> 'sent') from public.canvas_push_batches where id = {b1}$q$, 'done/94');
select pg_temp.eq('Canvas now holds the curve score', $q$select (select score from cv where cu = 900004)::text$q$, (select ((array[20,6,20,13,3,20,6,20,19,5,20,20,12,6,15,20,14,20,20,20,20,3,19,20,20,14,6,7,20,8,13,20,12,19,11,20,null,5,20,20,20,20,20,19,20,5,20,20,20,20,20,20,20,8,18,18,15,null,13,20,5,20,20,20,16,20,8,3,20,20,18,20,18,19,null,20,16,20,18,16,20,20,11,20,20,20,18,20,15,20,20,20,20,20,19,9])[4])::numeric(6,2)::text));
select pg_temp.t('zeros stayed blank and the excused student was marked excused', $q$select (select score is null and not excused from cv where cu = 900037) and (select score is null and excused from cv where cu = 900002)$q$);
select pg_temp.eq('claim after finish returns nothing', $q$select count(*)::text from public.claim_canvas_pushes(1000)$q$, '0');

-- ===================================================================== ledger change, drift, superseded

select pg_temp.as_('t1');
select pg_temp.errs('c2 earns 6 more hours', $q$select public.adjust_hours({c4}, 6, 'curve test')$q$, null);
select pg_temp.putq('b2', $q$select gen_random_uuid()$q$);
update cv set score = score + 1 where cu = 900005;
select pg_temp.as_svc();
select pg_temp.runj('P2', $q$select public.preview_canvas_batch({t1}, {b2}, {cva}, pg_temp.cvj())::text$q$);
select pg_temp.as_back();
select pg_temp.eq('ledger change shows as one raise and an edit made in Canvas as drift', $q$select (pg_temp.getj('P2') -> 'counts' ->> 'up') || '/' || (pg_temp.getj('P2') -> 'counts' ->> 'drift')$q$, '1/1');
select pg_temp.as_svc();
select pg_temp.eq('default confirm skips the drifted student', $q$select (public.confirm_canvas_batch({t1}, {b2}, pg_temp.cvj())).counts ->> 'pushed'$q$, '1');
select pg_temp.as_back();
select pg_temp.eq('worker writes the one raise', $q$select pg_temp.work({b2})::text$q$, '1');
select pg_temp.eq('drifted score is untouched in Canvas', $q$select (select score from cv where cu = 900005)::text$q$, (select (((array[20,6,20,13,3,20,6,20,19,5,20,20,12,6,15,20,14,20,20,20,20,3,19,20,20,14,6,7,20,8,13,20,12,19,11,20,null,5,20,20,20,20,20,19,20,5,20,20,20,20,20,20,20,8,18,18,15,null,13,20,5,20,20,20,16,20,8,3,20,20,18,20,18,19,null,20,16,20,18,16,20,20,11,20,20,20,18,20,15,20,20,20,20,20,19,9])[5] + 1))::numeric(6,2)::text));

-- undoing batch one is refused: batch two also pushed c4
select pg_temp.errs('undo of an older batch that was pushed again', $q$select public.undo_canvas_batch({b1}, gen_random_uuid())$q$, 'batch_superseded');
select pg_temp.putq('u2', $q$select gen_random_uuid()$q$);
select pg_temp.errs('undo of batch two', $q$select public.undo_canvas_batch({b2}, {u2})$q$, null);
select pg_temp.errs('undo while another batch is sending', $q$select public.undo_canvas_batch({b2}, gen_random_uuid())$q$, 'batch_in_flight');
select pg_temp.eq('worker restores the snapshot', $q$select pg_temp.work({u2})::text$q$, '1');
select pg_temp.eq('undone batch is marked undone, the undo is done', $q$select (select status from public.canvas_push_batches where id = {b2}) || '/' || (select status from public.canvas_push_batches where id = {u2})$q$, 'undone/done');
select pg_temp.eq('Canvas holds the pre-batch value again', $q$select (select score from cv where cu = 900004)::text$q$, (select ((array[20,6,20,13,3,20,6,20,19,5,20,20,12,6,15,20,14,20,20,20,20,3,19,20,20,14,6,7,20,8,13,20,12,19,11,20,null,5,20,20,20,20,20,19,20,5,20,20,20,20,20,20,20,8,18,18,15,null,13,20,5,20,20,20,16,20,8,3,20,20,18,20,18,19,null,20,16,20,18,16,20,20,11,20,20,20,18,20,15,20,20,20,20,20,19,9])[4])::numeric(6,2)::text));
select pg_temp.putq('b3', $q$select gen_random_uuid()$q$);
select pg_temp.as_svc();
select pg_temp.runj('P3', $q$select public.preview_canvas_batch({t1}, {b3}, {cva}, pg_temp.cvj())::text$q$);
select pg_temp.as_back();
select pg_temp.eq('after the undo the raise is on offer again', $q$select (pg_temp.getj('P3') -> 'counts' ->> 'up')$q$, '1');

-- undo of batch one needs batch two out of the way: the first batch restores blank to null
select pg_temp.errs('undo of batch one is allowed once batch two was undone', $q$select public.undo_canvas_batch({b1}, gen_random_uuid())$q$, null);
select pg_temp.eq('undo of the first batch writes blanks back', $q$select pg_temp.work((select id from public.canvas_push_batches where undo_of = {b1}))::text$q$, '94');
select pg_temp.eq('Canvas is blank again', $q$select count(*)::text from cv where score is not null and cu <> 900005$q$, '0');
select pg_temp.eq('batch one is undone', $q$select status from public.canvas_push_batches where id = {b1}$q$, 'undone');
select pg_temp.t('blank restored as null, not zero', $q$select bool_and(last_sent_score is null) from public.canvas_pushes where batch_id = (select id from public.canvas_push_batches where undo_of = {b1})$q$);

-- ===================================================================== freeze

select pg_temp.back();
select pg_temp.as_('c1');
select pg_temp.errs('student cannot freeze', $q$select public.freeze_curve({cva}, 'x')$q$, 'not_a_teacher');
select pg_temp.as_('t1');
select pg_temp.errs('freeze', $q$select public.freeze_curve({cva}, 'term over')$q$, null);
select pg_temp.eq('freeze stores the target', $q$select (public.curve_state({cva}) ->> 'target') || '/' || (public.curve_state({cva}) ->> 'source')$q$, '22.00/frozen');
select pg_temp.errs('cannot freeze twice', $q$select public.freeze_curve({cva}, 'again')$q$, 'already_frozen');
select pg_temp.eq('a zero-hour student scores 0 once frozen', $q$select public.curve_score({c37}, {cva})::text$q$, '0');
-- twelve students earn a lot: the live median would move, the frozen target does not
select pg_temp.back();
insert into public.hours_entries (school_id, person_id, kind, hours, reason, created_by)
select pg_temp.f('T'), pg_temp.f('c' || n), 'manual', 80, 'seed', pg_temp.f('t1') from generate_series(2, 60) n;
select pg_temp.as_('t1');
select pg_temp.t('freeze persists while the live median moves', $q$select (public.curve_state({cva}) ->> 'target')::numeric = 22 and (public.curve_state({cva}) ->> 'median')::numeric > 30$q$);
select pg_temp.back();
select public.canvas_resync();
select pg_temp.as_('t1');
select pg_temp.eq('resync does not unfreeze', $q$select (public.curve_state({cva}) ->> 'source')$q$, 'frozen');
select pg_temp.errs('unfreeze without a reason', $q$select public.unfreeze_curve({cva}, '   ')$q$, 'reason_required');
select pg_temp.errs('unfreeze with a reason', $q$select public.unfreeze_curve({cva}, 'late transfers added')$q$, null);
select pg_temp.eq('unfrozen target follows the median again (clamped to 30)', $q$select (public.curve_state({cva}) ->> 'target') || '/' || (public.curve_state({cva}) ->> 'source')$q$, '30.00/live');
select pg_temp.back();
select public.canvas_resync();
select pg_temp.as_('t1');
select pg_temp.eq('resync does not freeze again once a teacher unfroze', $q$select (public.curve_state({cva}) ->> 'source')$q$, 'live');

-- ===================================================================== reads

select pg_temp.eq('teacher reads the batches of the school', $q$select count(*)::text from public.canvas_push_batches$q$, '6');
select pg_temp.eq('teacher reads overrides', $q$select count(*)::text from public.canvas_overrides$q$, '2');
select pg_temp.as_('c1');
select pg_temp.eq('student reads no batches', $q$select count(*)::text from public.canvas_push_batches$q$, '0');
select pg_temp.eq('student reads no overrides', $q$select count(*)::text from public.canvas_overrides$q$, '0');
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
  if v_fail > 0 then raise exception 'canvas_curve: % assertion(s) failed', v_fail; end if;
end $$;
rollback;
