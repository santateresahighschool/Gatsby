-- SignUpGenius import backend test (migration 20261225100000).
-- Self-asserting; builds its own school and terms, applies a 20-row synthetic plan, undoes it,
-- re-applies, locks, undoes again, then exercises the ledger guard and purge_demo() on the seed.
-- Needs supabase/seed.sql loaded (the demo people). Always rolls back. Run as postgres:
--   psql -v ON_ERROR_STOP=1 -f supabase/tests/sug_import.sql
-- Addresses end in @pilot-test.invalid; every name and phone is invented.

\set ON_ERROR_STOP on
\set QUIET on
begin;
\o /dev/null

select set_config('request.jwt.claim.role', 'service_role', true);

create temp table res (n serial primary key, name text not null, ok boolean not null);
grant all on res to public;
grant all on sequence res_n_seq to public;

create function pg_temp.ck(p_name text, p_ok boolean, p_detail text default null) returns void
language plpgsql as $$
begin
  insert into res (name, ok) values (p_name, coalesce(p_ok, false));
  if not coalesce(p_ok, false) then raise warning 'FAIL: % %', p_name, coalesce('[' || p_detail || ']', ''); end if;
end $$;

-- The error message of a statement, or null when it succeeds. The attempt is rolled back.
create function pg_temp.err(p_sql text) returns text language plpgsql as $$
begin
  execute p_sql;
  return null;
exception when others then
  return sqlerrm;
end $$;

create function pg_temp.errs(p_name text, p_sql text, p_expected text) returns void language plpgsql as $$
declare r text := pg_temp.err(p_sql);
begin
  perform pg_temp.ck(p_name, r is not distinct from p_expected,
                     'got ' || coalesce(r, 'no error') || ', want ' || p_expected);
end $$;

create function pg_temp.eq(p_name text, p_sql text, p_expected text) returns void language plpgsql as $$
declare r text;
begin
  execute p_sql into r;
  perform pg_temp.ck(p_name, r is not distinct from p_expected,
                     'got ' || coalesce(r, 'null') || ', want ' || p_expected);
exception when others then
  perform pg_temp.ck(p_name, false, 'error: ' || sqlerrm);
end $$;

create temp table ctx (k text primary key, v text not null);
grant all on ctx to public;
create function pg_temp.c(p_k text) returns uuid language sql stable as $$ select v::uuid from ctx where k = p_k $$;

-- true once the access-core migration has made 'staff' a legal role
create function pg_temp.staff_ok() returns boolean language sql as $$
  select exists (select 1 from pg_constraint c
                  where c.conrelid = 'public.people'::regclass and c.contype = 'c'
                    and pg_get_constraintdef(c.oid) ilike '%role%' and pg_get_constraintdef(c.oid) like '%staff%')
$$;

-- ===================================================================== fixture

do $$
declare sc uuid; pham uuid; st uuid; ev uuid; sh uuid; g uuid;
begin
  insert into public.schools (slug, name, timezone, student_domains, staff_domains, hours_goal)
  values ('imp-test', 'Import Test School', 'America/Los_Angeles', array['students.pilot-test.invalid'],
          array['pilot-test.invalid'], 25) returning id into sc;
  insert into public.terms (school_id, name, starts_on, ends_on) values
    (sc, 'Fall 2026', date '2026-07-21', date '2026-12-17'),
    (sc, 'Spring 2027', date '2026-12-18', date '2027-06-30');
  insert into public.people (school_id, email, full_name, role, status)
  values (sc, 'pham@pilot-test.invalid', 'Pilot Pham',
          case when pg_temp.staff_ok() then 'staff' else 'teacher' end, 'active') returning id into pham;
  if pg_temp.staff_ok() and exists (select 1 from information_schema.columns
       where table_schema = 'public' and table_name = 'people' and column_name = 'is_admin') then
    update public.people set is_admin = true where id = pham;
  end if;
  -- Pham's own untagged history: it must survive every undo
  insert into public.people (school_id, email, full_name, role, grade)
  values (sc, 'own@pilot-test.invalid', 'Pilot Own', 'student', 11) returning id into st;
  insert into public.events (school_id, title, credit_rule, fixed_hours, created_by)
  values (sc, 'Own event', 'fixed', 1, pham) returning id into ev;
  insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity)
  values (ev, sc, timestamptz '2026-10-01 15:00-07', timestamptz '2026-10-01 16:00-07', 5) returning id into sh;
  insert into public.signups (shift_id, person_id, slot, state, review_status, reviewed_by, reviewed_at)
  values (sh, st, 'confirmed', 'active', 'present', pham, timestamptz '2026-10-01 16:00-07') returning id into g;
  insert into public.hours_entries (school_id, person_id, kind, hours, reason, signup_id, effective_at, created_by)
  values (sc, st, 'shift', 1, 'Own event', g, timestamptz '2026-10-01 16:00-07', pham);
  insert into ctx values ('school', sc::text), ('pham', pham::text), ('own', st::text);
end $$;

-- Synthetic 20-row plan: 8 people, 4 events, 6 shifts, 18 signups (15 past with hours, 3 future), 2 grants.
create function pg_temp.mkplan(p_links jsonb default '[]') returns jsonb language sql as $$
  select jsonb_build_object(
    'version', 1,
    'actor_email', 'pham@pilot-test.invalid',
    'links', p_links,
    'people',
      (select jsonb_agg(jsonb_build_object('key', 's' || i, 'email', 's' || i || '@students.pilot-test.invalid',
          'full_name', 'Student ' || i, 'role', 'student', 'status', case when i = 5 then 'disabled' else 'active' end,
          'grade', 10, 'canvas_user_id', (9000 + i)::text, 'phone', '+14155550999')) from generate_series(1, 5) i)
      || (select jsonb_agg(jsonb_build_object('key', 't' || i, 'email', 't' || i || '@pilot-test.invalid',
          'full_name', 'Teacher ' || i, 'role', 'staff', 'status', 'active', 'phone', '+1415555010' || i)) from generate_series(1, 3) i),
    'events', jsonb_build_array(
      jsonb_build_object('key', 'e1', 'title', 'Import A', 'audience', 'students', 'fixed_hours', 2),
      jsonb_build_object('key', 'e2', 'title', 'Import B', 'audience', 'students', 'fixed_hours', 1.5),
      jsonb_build_object('key', 'e3', 'title', 'Import C', 'audience', 'staff', 'fixed_hours', 1),
      jsonb_build_object('key', 'e4', 'title', 'Import D', 'audience', 'staff', 'fixed_hours', 1)),
    'shifts', jsonb_build_array(
      jsonb_build_object('key', 'h1', 'event_key', 'e1', 'starts_local', '2026-09-10 15:00', 'ends_local', '2026-09-10 17:00', 'capacity', 6),
      jsonb_build_object('key', 'h2', 'event_key', 'e1', 'starts_local', '2026-09-11 15:00', 'ends_local', '2026-09-11 17:00', 'capacity', 6),
      jsonb_build_object('key', 'h3', 'event_key', 'e2', 'starts_local', '2026-10-05 12:00', 'ends_local', '2026-10-05 13:30', 'capacity', 6),
      jsonb_build_object('key', 'h4', 'event_key', 'e3', 'starts_local', '2026-11-02 15:00', 'ends_local', '2026-11-02 16:00', 'capacity', 6),
      jsonb_build_object('key', 'h5', 'event_key', 'e4', 'starts_local', '2027-05-20 15:00', 'ends_local', '2027-05-20 16:00', 'capacity', 6),
      jsonb_build_object('key', 'h6', 'event_key', 'e4', 'starts_local', '2027-05-21 15:00', 'ends_local', '2027-05-21 16:00', 'capacity', 6)),
    'signups',
      (select jsonb_agg(jsonb_build_object('key', 'g_' || h || '_s' || i, 'shift_key', 'h' || h, 'person_key', 's' || i,
          'created_at', '2026-09-01T12:00:00Z', 'reviewed', true, 'hours', case h when 3 then 1.5 else 2 end,
          'assigner_key', 't1', 'club', 'Key Club', 'note', 'synthetic'))
         from generate_series(1, 3) h, generate_series(1, 4) i)
      || (select jsonb_agg(jsonb_build_object('key', 'g_4_t' || i, 'shift_key', 'h4', 'person_key', 't' || i,
          'created_at', '2026-10-20T12:00:00Z', 'reviewed', true, 'hours', 1)) from generate_series(1, 3) i)
      || jsonb_build_array(
          jsonb_build_object('key', 'g_5_t1', 'shift_key', 'h5', 'person_key', 't1', 'created_at', '2026-12-10T12:00:00Z', 'reviewed', false),
          jsonb_build_object('key', 'g_5_t2', 'shift_key', 'h5', 'person_key', 't2', 'created_at', '2026-12-10T12:00:00Z', 'reviewed', false),
          jsonb_build_object('key', 'g_6_t3', 'shift_key', 'h6', 'person_key', 't3', 'created_at', '2026-12-10T12:00:00Z', 'reviewed', false)),
    'entries', jsonb_build_array(
      jsonb_build_object('key', 'n1', 'person_key', 's1', 'hours', 15, 'reason', 'Homecoming 15 Hours', 'effective_local', '2026-10-15 12:00', 'assigner_key', 't1'),
      jsonb_build_object('key', 'n2', 'person_key', 't1', 'hours', 20, 'reason', 'Club Supervision', 'effective_local', '2026-10-15 12:00', 'assigner_key', 't1')))
$$;

-- Counts of everything the run tags, plus all rows of the test school, as one comparable string.
create function pg_temp.tagged() returns text language sql as $$
  select concat_ws(',',
    (select count(*) from public.people where import_run_id is not null),
    (select count(*) from public.events where import_run_id is not null),
    (select count(*) from public.shifts where import_run_id is not null),
    (select count(*) from public.signups where import_run_id is not null),
    (select count(*) from public.hours_entries where import_run_id is not null))
$$;

create function pg_temp.mine() returns text language sql as $$
  select concat_ws(',',
    (select count(*) from public.people where school_id = pg_temp.c('school')),
    (select count(*) from public.events where school_id = pg_temp.c('school')),
    (select count(*) from public.shifts where school_id = pg_temp.c('school')),
    (select count(*) from public.signups g join public.shifts s on s.id = g.shift_id where s.school_id = pg_temp.c('school')),
    (select count(*) from public.hours_entries where school_id = pg_temp.c('school')))
$$;

create function pg_temp.newrun(p_sha text, p_plan jsonb) returns uuid language sql as $$
  insert into public.import_runs (school_id, kind, source_sha256, plan)
  values (pg_temp.c('school'), 'sug', p_sha, p_plan) returning id
$$;

-- ===================================================================== preflight

-- 1. role staff is missing before the access-core constraint exists (skipped once it does)
do $$
declare v_run uuid := pg_temp.newrun('sha-staff', pg_temp.mkplan());
begin
  if not pg_temp.staff_ok() then
    perform pg_temp.errs('role_staff_missing', format('select public.import_apply(%L)', v_run), 'role_staff_missing');
    alter table public.people drop constraint people_role_check;
    alter table public.people add constraint people_role_check check (role in ('student', 'teacher', 'staff'));
  end if;
end $$;

-- 2. an unresolved link card blocks the apply
do $$
declare v_run uuid := pg_temp.newrun('sha-link', pg_temp.mkplan('[{"id":"l1","resolved":false}]'));
begin
  perform pg_temp.errs('unresolved_link_card', format('select public.import_apply(%L)', v_run), 'unresolved_link_card');
  perform pg_temp.ck('no rows after refused apply', pg_temp.tagged() = '0,0,0,0,0', pg_temp.tagged());
end $$;

-- ===================================================================== apply, twice

do $$
declare
  v_run uuid := pg_temp.newrun('sha-main', pg_temp.mkplan('[{"id":"l1","resolved":true}]'));
  v_rep jsonb; v_rep2 jsonb; v_before text := pg_temp.mine();
begin
  insert into ctx values ('run', v_run::text);
  v_rep := public.import_apply(v_run);
  perform pg_temp.ck('apply tags 8,4,6,18,17', pg_temp.tagged() = '8,4,6,18,17', pg_temp.tagged());
  perform pg_temp.ck('report counts', v_rep #>> '{people,inserted}' = '8' and v_rep #>> '{events,inserted}' = '4'
    and v_rep #>> '{shifts,inserted}' = '6' and v_rep #>> '{signups,inserted}' = '18'
    and v_rep #>> '{shift_entries,inserted}' = '15' and v_rep #>> '{grant_entries,inserted}' = '2', v_rep::text);
  perform pg_temp.ck('hours_mismatch empty', v_rep #> '{verification,hours_mismatch}' = '[]'::jsonb, (v_rep #> '{verification,hours_mismatch}')::text);
  perform pg_temp.ck('no row missing a tag', (v_rep #>> '{verification,rows_missing_tag}')::int = 0);
  perform pg_temp.ck('three future signups', (v_rep #>> '{verification,future_active_signups}')::int = 3, (v_rep #>> '{verification,future_active_signups}'));
  perform pg_temp.ck('no student phone', (v_rep #>> '{verification,student_phones}')::int = 0);
  perform pg_temp.ck('5 student canvas links', (select count(*) from public.canvas_links where school_id = pg_temp.c('school')) = 5);
  perform pg_temp.ck('3 staff phones stored unconfirmed', (select count(*) from public.person_sms s join public.people p on p.id = s.person_id
    where p.import_run_id = v_run and p.role = 'staff' and s.phone_confirmed_at is null and s.sms_opt_in_at is null) = 3);
  perform pg_temp.ck('fall hours 8x? sum', (v_rep #>> '{verification,fall_hours_imported}')::numeric = 4 * 5.5 + 3 + 35 + 0, (v_rep #>> '{verification,fall_hours_imported}'));
  perform pg_temp.ck('phones nulled out of plan', not exists (
    select 1 from public.import_runs r, jsonb_array_elements(r.plan -> 'people') p where r.id = v_run and p ? 'phone'));
  perform pg_temp.ck('status applied', (select status from public.import_runs where id = v_run) = 'applied');
  perform pg_temp.ck('imported rows in the right term', (select count(*) from public.hours_entries h join public.terms t on t.id = h.term_id
    where h.import_run_id = v_run and t.name = 'Fall 2026') = 17);
  perform pg_temp.ck('timezone: h1 starts 22:00Z', (select starts_at from public.shifts where import_key = 'h1') = timestamptz '2026-09-10 22:00+00');
  perform pg_temp.ck('signup created_at kept', (select created_at from public.signups where import_key = 'g_1_s1') = timestamptz '2026-09-01 12:00+00');
  perform pg_temp.ck('club and note kept', (select club || note from public.signups where import_key = 'g_1_s1') = 'Key Clubsynthetic');

  v_rep2 := public.import_apply(v_run);
  perform pg_temp.ck('second apply inserts 0', (v_rep2 #>> '{people,inserted}')::int + (v_rep2 #>> '{events,inserted}')::int
    + (v_rep2 #>> '{shifts,inserted}')::int + (v_rep2 #>> '{signups,inserted}')::int
    + (v_rep2 #>> '{shift_entries,inserted}')::int + (v_rep2 #>> '{grant_entries,inserted}')::int = 0, v_rep2::text);
  perform pg_temp.ck('still 8,4,6,18,17 after second apply', pg_temp.tagged() = '8,4,6,18,17', pg_temp.tagged());

  -- the same file in a second run is refused while the first is applied
  perform pg_temp.errs('same file twice', format('select public.import_apply(%L)',
    pg_temp.newrun('sha-main', pg_temp.mkplan())), 'file_already_applied');
end $$;

-- ===================================================================== undo while provisional

do $$
declare v_run uuid := pg_temp.c('run'); v_res jsonb; v_pham uuid := pg_temp.c('pham');
begin
  perform pg_temp.errs('undo needs a reason', format('select public.undo_import(%L, %L)', v_run, ' '), 'reason_required');
  -- a late-drop alert on an imported signup must not block the undo (staff_alerts cascades)
  insert into public.staff_alerts (school_id, kind, person_id, shift_id, signup_id, reason)
  select s.school_id, 'dropped_late', g.person_id, g.shift_id, g.id, 'test alert'
    from public.signups g join public.shifts s on s.id = g.shift_id where g.import_key = 'g_1_s1';
  v_res := public.undo_import(v_run, 'test undo');
  perform pg_temp.ck('undo takes the staff alert with it', (select count(*) from public.staff_alerts where reason = 'test alert') = 0);
  perform pg_temp.ck('undo deletes every tagged row', pg_temp.tagged() = '0,0,0,0,0', pg_temp.tagged());
  perform pg_temp.ck('undo result counts', v_res ->> 'entries' = '17' and v_res ->> 'signups' = '18' and v_res ->> 'people' = '8', v_res::text);
  perform pg_temp.ck('only Pham-side rows remain', pg_temp.mine() = '2,1,1,1,1', pg_temp.mine());
  perform pg_temp.ck('Pham untouched', exists (select 1 from public.people where id = v_pham)
    and (select count(*) from public.hours_entries where person_id = pg_temp.c('own') and voided_at is null) = 1);
  perform pg_temp.ck('undone with reason', (select status || undo_reason from public.import_runs where id = v_run) = 'undonetest undo');
  perform pg_temp.ck('canvas links gone with the people', (select count(*) from public.canvas_links where school_id = pg_temp.c('school')) = 0);
end $$;

-- ===================================================================== re-apply, lock, undo as void

do $$
declare v_run uuid := pg_temp.c('run'); v_rep jsonb; v_res jsonb;
begin
  v_rep := public.import_apply(v_run);
  perform pg_temp.ck('re-apply after undo restores 8,4,6,18,17', pg_temp.tagged() = '8,4,6,18,17', pg_temp.tagged());
  perform pg_temp.ck('re-apply report notes the earlier undo', (select report ? 'previous_undo' from public.import_runs where id = v_run));
  perform public.lock_import(v_run);
  perform pg_temp.ck('locked', (select status from public.import_runs where id = v_run) = 'locked');
  perform pg_temp.errs('lock only while applied', format('select public.lock_import(%L)', v_run), 'run_not_applied');

  v_res := public.undo_import(v_run, 'after lock');
  perform pg_temp.ck('locked undo keeps rows', pg_temp.tagged() = '8,4,6,18,17', pg_temp.tagged());
  perform pg_temp.ck('locked undo voids all 17 entries', (select count(*) from public.hours_entries
    where import_run_id = v_run and voided_at is not null and void_reason = 'import undone: after lock') = 17, v_res::text);
  perform pg_temp.ck('locked undo removes the 3 future signups', v_res ->> 'future_signups_removed' = '3'
    and (select count(*) from public.signups where import_run_id = v_run and state = 'active' and
         shift_id in (select id from public.shifts where starts_at > now())) = 0, v_res::text);
  perform pg_temp.ck('Pham still untouched', (select count(*) from public.hours_entries where person_id = pg_temp.c('own') and voided_at is null) = 1);
  perform pg_temp.ck('ends undone', (select status from public.import_runs where id = v_run) = 'undone');
  perform pg_temp.errs('a locked run that was undone cannot be applied again',
    format('select public.import_apply(%L)', v_run), 'run_not_applicable');
end $$;

-- ===================================================================== ledger stays append-only

select pg_temp.errs('plain delete raises ledger_is_append_only',
  format('delete from public.hours_entries where person_id = %L', pg_temp.c('own')), 'ledger_is_append_only');
select pg_temp.errs('delete of an imported row outside undo raises',
  'delete from public.hours_entries where import_run_id is not null', 'ledger_is_append_only');
select pg_temp.errs('update still raises', format('update public.hours_entries set hours = 9 where person_id = %L', pg_temp.c('own')),
  'ledger_is_append_only');

-- ===================================================================== purge_demo on the seed

do $$
declare
  v_demo integer := (select count(*) from public.people where email like '%.example');
  v_mine text := pg_temp.mine();
  v_seed uuid := (select id from public.schools where slug = 'sths');
  v_dry jsonb; v_res jsonb; v_err text;
begin
  perform pg_temp.ck('seed demo people present', v_demo = 43, v_demo::text);
  v_dry := public.purge_demo(true);
  perform pg_temp.ck('dry run deletes nothing', (select count(*) from public.people where email like '%.example') = 43);

  -- a real person with a signup on a demo shift blocks the purge, and nothing is left behind
  begin
    insert into public.people (school_id, email, full_name, role, grade)
    values (v_seed, 'real@pilot-test.invalid', 'Pilot Real', 'student', 10);
    insert into public.signups (shift_id, person_id, slot, state)
    select s.id, (select id from public.people where email = 'real@pilot-test.invalid'), 'confirmed', 'active'
      from public.shifts s join public.events e on e.id = s.event_id
     where s.school_id = v_seed and s.starts_at > now() and s.confirmed_count < s.capacity
     order by s.starts_at limit 1;
    perform public.purge_demo(false);
    v_err := 'no error';
  exception when others then
    v_err := sqlerrm;
  end;
  perform pg_temp.ck('purge refuses with demo_has_real_activity', v_err = 'demo_has_real_activity', v_err);
  perform pg_temp.ck('refusal left everything', (select count(*) from public.people where email like '%.example') = 43
    and not exists (select 1 from public.people where email = 'real@pilot-test.invalid'));

  v_res := public.purge_demo(false);
  perform pg_temp.ck('purge counts match the dry run', v_res = v_dry, v_res::text || ' vs ' || v_dry::text);
  perform pg_temp.ck('no .example people left', (select count(*) from public.people where email like '%.example') = 0);
  perform pg_temp.ck('no demo events, shifts, signups, entries left',
    (select count(*) from public.events where school_id = v_seed) = 0
    and (select count(*) from public.shifts where school_id = v_seed) = 0
    and (select count(*) from public.hours_entries where school_id = v_seed) = 0
    and (select count(*) from public.signups g join public.shifts s on s.id = g.shift_id where s.school_id = v_seed) = 0);
  perform pg_temp.ck('real rows untouched', pg_temp.mine() = v_mine, pg_temp.mine() || ' vs ' || v_mine);
  perform pg_temp.ck('purge recorded', exists (select 1 from public.import_runs where kind = 'purge_demo' and report ->> 'people' = '43'));
  perform pg_temp.ck('second purge is a no-op', (public.purge_demo(false) ->> 'people') = '0');
end $$;

-- non-service callers are refused
set local role authenticated;
select pg_temp.ck('authenticated cannot purge', pg_temp.err('select public.purge_demo(false)') is not null);
reset role;

-- ===================================================================== summary

\o
\set QUIET off
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from res;
select n, name from res where not ok order by n;
do $$
declare v_fail integer;
begin
  select count(*) into v_fail from res where not ok;
  if v_fail > 0 then raise exception 'sug_import: % assertion(s) failed', v_fail; end if;
end $$;
rollback;
