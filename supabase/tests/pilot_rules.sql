-- Pilot rules backend test (migrations 20261218110000 to 20261223100000).
-- One self-asserting script that builds its own school, people and shifts, checks every rule,
-- prints a summary and always rolls back. Run live as the postgres role:
--   /tmp/gatsby-pilot/psqlg.sh -f supabase/tests/pilot_rules.sql
-- Phones are fake (+1415555 01xx), addresses end in @pilot-test.invalid. Any failed assertion makes
-- the script end with an error after the summary.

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

-- Acts as a person at the database layer only: their claims, but the owner role. The old door_* RPCs are not
-- granted to authenticated any more (the kiosk screen reaches them through the PIN-checked names), so their rules
-- are tested as the owner would reach them.
create function pg_temp.as_door(p_key text) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.f('a_' || p_key))::text, true);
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

-- ===================================================================== fixture helpers

create function pg_temp.mkp(p_key text, p_school uuid, p_role text, p_grade integer default 10,
  p_status text default 'active', p_name text default null) returns void language plpgsql as $$
declare v_auth uuid := gen_random_uuid(); v_id uuid;
begin
  insert into auth.users (id, aud, role, email)
  values (v_auth, 'authenticated', 'authenticated', p_key || '@pilot-test.invalid');
  insert into public.people (school_id, auth_user_id, email, full_name, role, status, grade)
  values (p_school, v_auth, p_key || '@pilot-test.invalid',
          coalesce(p_name, 'Pilot ' || initcap(p_role) || ' ' || upper(p_key)), p_role, p_status,
          case when p_role = 'student' then p_grade end)
  returning id into v_id;
  perform pg_temp.put(p_key, v_id);
  perform pg_temp.put('a_' || p_key, v_auth);
end $$;

create function pg_temp.opt(p_key text, p_k integer) returns void language plpgsql as $$
begin
  insert into public.person_sms (person_id, phone, sms_opt_in_at, sms_opt_in_source, sms_consent_version)
  values (pg_temp.f(p_key), '+141555501' || lpad(p_k::text, 2, '0'), now(), 'test', 'v1');
end $$;

create function pg_temp.mksh(p_key text, p_event text, p_start timestamptz, p_end timestamptz, p_cap integer)
returns void language plpgsql as $$
declare v_id uuid;
begin
  insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity)
  values (pg_temp.f(p_event), pg_temp.f('T'), p_start, p_end, p_cap) returning id into v_id;
  perform pg_temp.put(p_key, v_id);
end $$;

create function pg_temp.su(p_shift text, p_person text, p_slot text default 'confirmed')
returns void language plpgsql as $$
declare v_id uuid;
begin
  insert into public.signups (shift_id, person_id, slot)
  values (pg_temp.f(p_shift), pg_temp.f(p_person), p_slot) returning id into v_id;
  perform pg_temp.put('g_' || p_shift || '_' || p_person, v_id);
end $$;

create function pg_temp.mkse(p_shift text, p_person text, p_method text, p_closed boolean, p_auto boolean default false)
returns void language plpgsql as $$
declare s public.shifts;
begin
  select * into s from public.shifts where id = pg_temp.f(p_shift);
  insert into public.sessions (signup_id, shift_id, person_id, checked_in_at, checked_out_at, method, auto_closed)
  values (pg_temp.f('g_' || p_shift || '_' || p_person), s.id, pg_temp.f(p_person),
          s.starts_at + interval '5 minutes', case when p_closed then s.ends_at end, p_method, p_auto);
end $$;

-- ===================================================================== fixtures

do $$
declare
  tz constant text := 'America/Los_Angeles';
  v_today date := (now() at time zone tz)::date;
  v_mid timestamptz := ((now() at time zone tz)::date)::timestamp at time zone tz;
  v_win timestamptz := greatest(now() - interval '1 hour', v_mid);
  v_t uuid; v_o uuid; v_id uuid; k text;
begin
  insert into public.schools (slug, name, timezone)
  values ('pilot-t-' || substr(md5(random()::text), 1, 10), 'Pilot Test School', tz) returning id into v_t;
  insert into public.schools (slug, name, timezone)
  values ('pilot-o-' || substr(md5(random()::text), 1, 10), 'Pilot Other School', tz) returning id into v_o;
  perform pg_temp.put('T', v_t);
  perform pg_temp.put('O', v_o);

  insert into public.terms (school_id, name, starts_on, ends_on)
  values (v_t, 'Fall', v_today - 120, v_today - 8) returning id into v_id;
  perform pg_temp.put('term_fall', v_id);
  insert into public.terms (school_id, name, starts_on, ends_on)
  values (v_t, 'Spring', v_today - 7, v_today + 120) returning id into v_id;
  perform pg_temp.put('term_spring', v_id);
  insert into public.terms (school_id, name, starts_on, ends_on)
  values (v_o, 'Other term', v_today - 7, v_today + 120) returning id into v_id;
  perform pg_temp.put('term_other', v_id);

  perform pg_temp.mkp('t1', v_t, 'staff');
  perform pg_temp.mkp('to1', v_o, 'staff');
  update public.people set is_admin = true where id in (pg_temp.f('t1'), pg_temp.f('to1'));
  perform pg_temp.mkp('o1', v_o, 'student', 10, 'active', 'Other School Student');
  for k in select 's' || g from generate_series(1, 19) g loop
    perform pg_temp.mkp(k, v_t, 'student');
  end loop;
  perform pg_temp.mkp('s20', v_t, 'student', 12);
  foreach k in array array['p1','fa','fb','fc','na','nb','nc','ca','d1','d2','m1','m2','m3','r1','r2','r3','r4'] loop
    perform pg_temp.mkp(k, v_t, 'student');
  end loop;
  perform pg_temp.mkp('x1', v_t, 'student', 10, 'disabled');
  insert into auth.users (id, aud, role, email)
  values (gen_random_uuid(), 'authenticated', 'authenticated', 'stranger@pilot-test.invalid')
  returning id into v_id;
  perform pg_temp.put('a_stranger', v_id);

  insert into public.events (school_id, title, location, credit_rule, fixed_hours, drop_in, created_by)
  values (v_t, 'Pilot Fixed Event', 'Gym', 'fixed', 2, false, pg_temp.f('t1')) returning id into v_id;
  perform pg_temp.put('evF', v_id);
  insert into public.events (school_id, title, location, credit_rule, fixed_hours, drop_in, created_by)
  values (v_t, 'Pilot Actual Event', 'Lab', 'actual', 2, false, pg_temp.f('t1')) returning id into v_id;
  perform pg_temp.put('evA', v_id);
  insert into public.events (school_id, title, location, credit_rule, fixed_hours, drop_in, created_by)
  values (v_t, 'Pilot Hall Event', 'Hall', 'fixed', 2, false, pg_temp.f('t1')) returning id into v_id;
  perform pg_temp.put('evL', v_id);

  perform pg_temp.mksh('past',  'evF', now() - interval '5 hours', now() - interval '3 hours', 5);
  perform pg_temp.mksh('past2', 'evF', now() - interval '5 hours', now() - interval '3 hours', 10);
  perform pg_temp.mksh('pastA', 'evA', now() - interval '5 hours', now() - interval '4 hours', 5);
  perform pg_temp.mksh('fall',  'evF', now() - interval '30 days', now() - interval '30 days' + interval '2 hours', 5);
  perform pg_temp.mksh('live',  'evF', v_win, now() + interval '2 hours', 3);
  perform pg_temp.mksh('live2', 'evF', v_win, now() + interval '2 hours', 5);
  perform pg_temp.mksh('fut',   'evF', now() + interval '7 days', now() + interval '7 days 2 hours', 1);
  perform pg_temp.mksh('fut2',  'evF', now() + interval '8 days', now() + interval '8 days 2 hours', 5);
  perform pg_temp.mksh('fut3',  'evF', now() + interval '9 days', now() + interval '9 days 2 hours', 5);
  perform pg_temp.mksh('near',  'evF', now() + interval '1 hour', now() + interval '3 hours', 1);
  perform pg_temp.mksh('rem',   'evF', ((v_today + 1) + time '10:00') at time zone tz,
                                       ((v_today + 1) + time '12:00') at time zone tz, 3);
  perform pg_temp.mksh('dis',   'evF', now() + interval '10 days', now() + interval '10 days 2 hours', 1);
  perform pg_temp.mksh('locs',  'evL', now() + interval '11 days', now() + interval '11 days 2 hours', 5);

  -- finished shift: kiosk session (left open), poster session, nothing, and a waitlisted student
  perform pg_temp.su('past', 's1'); perform pg_temp.su('past', 's2'); perform pg_temp.su('past', 's3');
  perform pg_temp.su('past', 's4', 'waitlist');
  perform pg_temp.mkse('past', 's1', 'kiosk_code', false);
  perform pg_temp.mkse('past', 's2', 'poster_code', false);
  -- second finished shift for the flag rules
  perform pg_temp.su('past2', 's16'); perform pg_temp.su('past2', 's17'); perform pg_temp.su('past2', 's18');
  perform pg_temp.mkse('past2', 's16', 'kiosk_code', true, true);
  perform pg_temp.mkse('past2', 's17', 'poster_code', true);
  perform pg_temp.mkse('past2', 's18', 'poster_code', true);
  perform pg_temp.su('pastA', 's14');
  perform pg_temp.su('fall', 's9');
  perform pg_temp.su('live2', 's15'); perform pg_temp.su('live2', 'p1');
  perform pg_temp.su('near', 'na'); perform pg_temp.su('near', 'nb', 'waitlist');
  perform pg_temp.su('fut3', 'm1'); perform pg_temp.su('fut3', 'm2'); perform pg_temp.su('fut3', 's14');
  perform pg_temp.su('fut3', 'ca'); perform pg_temp.su('fut2', 'ca');
  perform pg_temp.su('rem', 'r1'); perform pg_temp.su('rem', 'r2'); perform pg_temp.su('rem', 'r4');
  perform pg_temp.su('rem', 'r3', 'waitlist');
  perform pg_temp.su('dis', 'd1'); perform pg_temp.su('dis', 'd2', 'waitlist');
  perform pg_temp.su('locs', 'm3');

  -- texts: opted in with fake phones, none confirmed yet
  perform pg_temp.opt('fb', 22);
  perform pg_temp.opt('m1', 31); perform pg_temp.opt('m2', 32); perform pg_temp.opt('m3', 33);
  perform pg_temp.opt('r1', 41); perform pg_temp.opt('r3', 43); perform pg_temp.opt('r4', 44);
  perform pg_temp.opt('d1', 51);

  foreach k in array array['r1','r2','r3','add','hrs','rem','bl1','bl2','abs'] loop
    perform pg_temp.put('b_' || k, gen_random_uuid());
  end loop;
end $$;

-- ===================================================================== M1 terms

select pg_temp.back();
select pg_temp.eq('M1 school hours_goal defaults to 25', $q$select hours_goal::text from public.schools where id = {T}$q$, '25.00');
select pg_temp.t('M1 term_for(now) is the current term', $q$select public.term_for({T}, now()) = {term_spring}$q$);
select pg_temp.t('M1 term_for(now - 30d) is Fall', $q$select public.term_for({T}, now() - interval '30 days') = {term_fall}$q$);
select pg_temp.t('M1 term_for(now - 200d) falls back to the earliest term', $q$select public.term_for({T}, now() - interval '200 days') = {term_fall}$q$);
select pg_temp.errl('M1 overlapping term refused (exclusion)',
  $q$insert into public.terms (school_id, name, starts_on, ends_on) values ({T}, 'Overlap', pg_temp.today() - 10, pg_temp.today() - 5)$q$,
  '%terms_no_overlap%');

select pg_temp.as_('t1');
select pg_temp.t('M1 current_term_id() follows the caller school', $q$select public.current_term_id() = {term_spring}$q$);
select pg_temp.errl('M1 teacher cannot add an overlapping term',
  $q$insert into public.terms (school_id, name, starts_on, ends_on) values ({T}, 'Overlap', pg_temp.today() - 10, pg_temp.today() - 5)$q$,
  '%terms_no_overlap%');
select pg_temp.errs('M1 teacher adds a free term',
  $q$insert into public.terms (school_id, name, starts_on, ends_on) values ({T}, 'Summer', pg_temp.today() + 121, pg_temp.today() + 150)$q$, null);
select pg_temp.eq('M1 teacher deletes it again', $q$with d as (delete from public.terms where school_id = {T} and name = 'Summer' returning 1) select count(*)::text from d$q$, '1');
select pg_temp.as_('s1');
select pg_temp.errl('M1 student cannot write terms',
  $q$insert into public.terms (school_id, name, starts_on, ends_on) values ({T}, 'Summer', pg_temp.today() + 121, pg_temp.today() + 150)$q$,
  '%row-level security%');
select pg_temp.as_('to1');
select pg_temp.errl('M1 other school teacher cannot write terms of T',
  $q$insert into public.terms (school_id, name, starts_on, ends_on) values ({T}, 'Summer', pg_temp.today() + 121, pg_temp.today() + 150)$q$,
  '%row-level security%');
select pg_temp.eq('M1 other school teacher sees none of the T terms', $q$select count(*)::text from public.terms where school_id = {T}$q$, '0');

-- Fall credit and Spring credit land in different terms
select pg_temp.as_('t1');
select pg_temp.eq('M1 review_signup(present) on the Fall shift', $q$select (public.review_signup({g_fall_s9}, true)).review_status$q$, 'present');
select pg_temp.eq('M1 adjust_hours s11 25h', $q$select (public.adjust_hours({s11}, 25, 'pilot test hours')).hours::text$q$, '25.00');
select pg_temp.eq('M1 adjust_hours s12 12.5h', $q$select (public.adjust_hours({s12}, 12.5, 'pilot test hours')).hours::text$q$, '12.50');
select pg_temp.eq('M1 adjust_hours s13 30h', $q$select (public.adjust_hours({s13}, 30, 'pilot test hours')).hours::text$q$, '30.00');
select pg_temp.eq('M1 adjust_hours d1 3h', $q$select (public.adjust_hours({d1}, 3, 'pilot test hours')).hours::text$q$, '3.00');
select pg_temp.back();
select pg_temp.t('M1 Fall shift credit carries the Fall term', $q$select term_id = {term_fall} from public.hours_entries where signup_id = {g_fall_s9} and voided_at is null$q$);
select pg_temp.t('M1 manual entry made now carries the Spring term', $q$select bool_and(term_id = {term_spring}) from public.hours_entries where person_id = {s11}$q$);
select pg_temp.eq('M1 person_hours (current term) is 0 for a Fall-only student', $q$select hours::text from public.person_hours where person_id = {s9}$q$, '0.00');
select pg_temp.t('M1 person_hours carries the current term id', $q$select term_id = {term_spring} from public.person_hours where person_id = {s9}$q$);
select pg_temp.eq('M1 person_term_hours Fall for s9 is 2.00', $q$select hours::text from public.person_term_hours where person_id = {s9} and term_id = {term_fall}$q$, '2.00');
select pg_temp.eq('M1 person_term_hours Spring for s9 is 0.00', $q$select hours::text from public.person_term_hours where person_id = {s9} and term_id = {term_spring}$q$, '0.00');
select pg_temp.eq('M1 person_term_hours has one row per term', $q$select count(*)::text from public.person_term_hours where person_id = {s9}$q$, '2');
select pg_temp.eq('M1 person_hours Spring for s11 is 25.00', $q$select hours::text from public.person_hours where person_id = {s11}$q$, '25.00');

-- ===================================================================== M2 + M3 batch review on the finished shift

select pg_temp.snap();
select pg_temp.t('M3 poster_code session is flagged on insert', $q$select needs_attention and attention_reasons = array['poster_code'] from public.sessions where signup_id = {g_past_s2}$q$);
select pg_temp.t('M3 kiosk_code session is not flagged', $q$select not needs_attention and attention_reasons = '{}' from public.sessions where signup_id = {g_past_s1}$q$);
select pg_temp.t('M3 auto_closed insert is flagged', $q$select needs_attention and attention_reasons = array['auto_closed'] from public.sessions where signup_id = {g_past2_s16}$q$);

select pg_temp.as_('t1');
select pg_temp.runj('R1', $q$select public.bulk_review({b_r1}, array[{g_past_s1},{g_past_s2},{g_past_s3},{g_past_s4},{g_fut3_s14},gen_random_uuid(),{g_past_s1}]::uuid[], true)::text$q$);
select pg_temp.eq('M2 bulk_review applied (duplicate id counted once)', $q$select pg_temp.getj('R1') ->> 'applied'$q$, '2');
select pg_temp.eq('M2 bulk_review result carries the batch id', $q$select pg_temp.getj('R1') ->> 'batch_id'$q$, (select v::text from fx where k = 'b_r1'));
select pg_temp.eq('M2 bulk_review skip reasons', $q$select pg_temp.reasons('R1')$q$,
  'needs_attention,shift_not_started,signup_not_found,waitlisted_cannot_attend');
select pg_temp.t('M3 present marking skips the poster_code session (needs_attention)',
  $q$select exists (select 1 from jsonb_array_elements(pg_temp.getj('R1') -> 'skipped') e
                     where e ->> 'id' = {g_past_s2}::text and e ->> 'reason' = 'needs_attention')$q$);
select pg_temp.t('M2 skip reason waitlisted_cannot_attend belongs to the waitlisted signup',
  $q$select exists (select 1 from jsonb_array_elements(pg_temp.getj('R1') -> 'skipped') e
                     where e ->> 'id' = {g_past_s4}::text and e ->> 'reason' = 'waitlisted_cannot_attend')$q$);
select pg_temp.t('M2 idempotent replay returns the identical jsonb',
  $q$select public.bulk_review({b_r1}, array[{g_past_s1}]::uuid[], true) = pg_temp.getj('R1')$q$);
select pg_temp.errs('M2 reusing a batch id for another kind', $q$select public.bulk_remove({b_r1}, array[{g_past_s1}]::uuid[], 'x')$q$, 'batch_id_in_use');
select pg_temp.errs('M2 batch id required', $q$select public.bulk_review(null, array[{g_past_s1}]::uuid[], true)$q$, 'batch_id_required');
select pg_temp.errs('M2 present flag required', $q$select public.bulk_review(gen_random_uuid(), array[{g_past_s1}]::uuid[], null)$q$, 'present_required');
select pg_temp.as_('s1');
select pg_temp.errs('M2 student cannot bulk review', $q$select public.bulk_review(gen_random_uuid(), array[{g_past_s1}]::uuid[], true)$q$, 'not_a_teacher');
select pg_temp.as_('to1');
select pg_temp.runj('R_O', $q$select public.bulk_review(gen_random_uuid(), array[{g_past_s1}]::uuid[], true)::text$q$);
select pg_temp.eq('M2 other school teacher cannot touch T signups', $q$select pg_temp.reasons('R_O')$q$, 'signup_not_found');

select pg_temp.back();
select pg_temp.eq('M2 credited both applied signups', $q$select count(*)::text from public.hours_entries where signup_id in ({g_past_s1}, {g_past_s3}) and voided_at is null$q$, '2');
select pg_temp.t('M1 shift credit made now lands in the Spring term', $q$select bool_and(term_id = {term_spring}) from public.hours_entries where signup_id = {g_past_s1}$q$);
select pg_temp.eq('M3 skipped flagged signup stays pending', $q$select review_status from public.signups where id = {g_past_s2}$q$, 'pending');
select pg_temp.t('M3 skipped session is still flagged', $q$select needs_attention from public.sessions where signup_id = {g_past_s2}$q$);
select pg_temp.eq('M2 review created a session for the signup without one', $q$select method from public.sessions where signup_id = {g_past_s3}$q$, 'teacher');
select pg_temp.t('M2 review closed the open session of s1', $q$select checked_out_at is not null from public.sessions where signup_id = {g_past_s1}$q$);

-- undo
select pg_temp.as_('t1');
select pg_temp.errs('M2 undo needs a reason', $q$select public.undo_batch({b_r1}, '   ')$q$, 'reason_required');
select pg_temp.errs('M2 undo of an unknown batch', $q$select public.undo_batch(gen_random_uuid(), 'x')$q$, 'batch_not_found');
select pg_temp.as_('to1');
select pg_temp.errs('M2 other school teacher cannot undo', $q$select public.undo_batch({b_r1}, 'x')$q$, 'batch_not_found');
select pg_temp.as_('t1');
select pg_temp.runj('U1', $q$select public.undo_batch({b_r1}, 'oops')::text$q$);
select pg_temp.eq('M2 undo reverted both items', $q$select pg_temp.getj('U1') ->> 'reverted'$q$, '2');
select pg_temp.eq('M2 undo skipped nothing', $q$select jsonb_array_length(pg_temp.getj('U1') -> 'skipped')::text$q$, '0');
select pg_temp.errs('M2 second undo refused', $q$select public.undo_batch({b_r1}, 'again')$q$, 'batch_already_undone');
select pg_temp.back();
select pg_temp.eq('M2 undo voided the hours', $q$select count(*)::text from public.hours_entries where signup_id in ({g_past_s1}, {g_past_s3}) and voided_at is null$q$, '0');
select pg_temp.eq('M2 undo void reason names the batch undo', $q$select count(*)::text from public.hours_entries where signup_id in ({g_past_s1}, {g_past_s3}) and void_reason = 'batch undone: oops'$q$, '2');
select pg_temp.eq('M2 undo deleted the session the batch created', $q$select count(*)::text from public.sessions where signup_id = {g_past_s3}$q$, '0');
select pg_temp.eq('M2 undo kept the pre-existing session', $q$select count(*)::text from public.sessions where signup_id = {g_past_s1}$q$, '1');
select pg_temp.t('M2 undo restored the open check-out', $q$select checked_out_at is null from public.sessions where signup_id = {g_past_s1}$q$);
select pg_temp.eq('M2 undo restored pending review', $q$select string_agg(review_status, ',' order by review_status) from public.signups where id in ({g_past_s1}, {g_past_s3})$q$, 'pending,pending');
select pg_temp.t('M2 batch row is voided with who and why', $q$select voided_at is not null and voided_by = {t1} and void_reason = 'oops' from public.batches where id = {b_r1}$q$);

-- second review including flagged
select pg_temp.as_('t1');
select pg_temp.runj('R2', $q$select public.bulk_review({b_r2}, array[{g_past_s1},{g_past_s2},{g_past_s3}]::uuid[], true, true)::text$q$);
select pg_temp.eq('M3 include_flagged applies the flagged session', $q$select pg_temp.getj('R2') ->> 'applied'$q$, '3');
select pg_temp.eq('M3 include_flagged skips nothing', $q$select pg_temp.reasons('R2')$q$, '');
select pg_temp.runj('R3', $q$select public.bulk_review({b_r3}, array[{g_past_s1}]::uuid[], true)::text$q$);
select pg_temp.eq('M2 skip reason no_change', $q$select pg_temp.reasons('R3')$q$, 'no_change');
select pg_temp.eq('M2 nothing applied on no_change', $q$select pg_temp.getj('R3') ->> 'applied'$q$, '0');
select pg_temp.back();
select pg_temp.t('M3 review clears needs_attention on the flagged session', $q$select not needs_attention and attention_cleared_by = {t1} from public.sessions where signup_id = {g_past_s2}$q$);
select pg_temp.eq('M3 flagged signup is now present', $q$select review_status from public.signups where id = {g_past_s2}$q$, 'present');
select pg_temp.eq('M2 re-review credits each signup once', $q$select count(*)::text from public.hours_entries where signup_id in ({g_past_s1}, {g_past_s2}, {g_past_s3}) and voided_at is null$q$, '3');

-- flags: absent is never blocked, single review clears, trigger paths
select pg_temp.t('M3 s18 flagged before review', $q$select needs_attention from public.sessions where signup_id = {g_past2_s18}$q$);
select pg_temp.as_('t1');
select pg_temp.runj('R_ABS', $q$select public.bulk_review({b_abs}, array[{g_past2_s18}]::uuid[], false)::text$q$);
select pg_temp.eq('M3 absent marking is not blocked by the flag', $q$select pg_temp.getj('R_ABS') ->> 'applied'$q$, '1');
select pg_temp.eq('M3 absent review_signup result', $q$select (public.review_signup({g_past2_s17}, true)).review_status$q$, 'present');
select pg_temp.back();
select pg_temp.t('M3 absent review clears needs_attention', $q$select not needs_attention from public.sessions where signup_id = {g_past2_s18}$q$);
select pg_temp.eq('M3 absent signup status', $q$select review_status from public.signups where id = {g_past2_s18}$q$, 'absent');
select pg_temp.t('M3 present review_signup clears needs_attention', $q$select not needs_attention from public.sessions where signup_id = {g_past2_s17}$q$);

-- s16: auto_closed fixed by hand clears, flipped again re-flags, teacher_set_session clears
select pg_temp.t('M3 s16 still flagged (auto_closed)', $q$select needs_attention from public.sessions where signup_id = {g_past2_s16}$q$);
update public.sessions set auto_closed = false where signup_id = pg_temp.f('g_past2_s16');
select pg_temp.t('M3 teacher fix (auto_closed false) clears the flag', $q$select not needs_attention and attention_cleared_at is not null from public.sessions where signup_id = {g_past2_s16}$q$);
update public.sessions set auto_closed = true where signup_id = pg_temp.f('g_past2_s16');
select pg_temp.t('M3 auto_closed flipping on flags again', $q$select needs_attention and attention_cleared_at is null and cardinality(attention_reasons) = 1 from public.sessions where signup_id = {g_past2_s16}$q$);
select pg_temp.as_('t1');
select pg_temp.eq('M3 teacher_set_session returns a session', $q$select (public.teacher_set_session({g_past2_s16}, now() - interval '4 hours 50 minutes', now() - interval '3 hours 10 minutes')).auto_closed::text$q$, 'false');
select pg_temp.back();
select pg_temp.t('M3 teacher_set_session clears needs_attention', $q$select not needs_attention and attention_cleared_by = {t1} from public.sessions where signup_id = {g_past2_s16}$q$);

-- ===================================================================== M2 bulk add / remove / hours on the live shift

select pg_temp.as_('t1');
select pg_temp.runj('BA', $q$select public.bulk_add_to_shift({b_add}, {live}, array[{s5},{s6},{s7},{s5},{to1},{x1},{s15}]::uuid[])::text$q$);
select pg_temp.eq('M2 bulk_add_to_shift applied (duplicate once)', $q$select pg_temp.getj('BA') ->> 'applied'$q$, '3');
select pg_temp.eq('M2 bulk_add_to_shift skip reasons', $q$select pg_temp.reasons('BA')$q$, 'overlap,person_not_found,person_not_found');
select pg_temp.t('M2 bulk_add_to_shift replay is identical', $q$select public.bulk_add_to_shift({b_add}, {live}, array[{s5}]::uuid[]) = pg_temp.getj('BA')$q$);
select pg_temp.errs('M2 add batch id reused for remove', $q$select public.bulk_remove({b_add}, array[gen_random_uuid()], 'x')$q$, 'batch_id_in_use');
select pg_temp.errs('M2 bulk_add_to_shift on a foreign shift', $q$select public.bulk_add_to_shift(gen_random_uuid(), gen_random_uuid(), array[{s5}]::uuid[])$q$, 'shift_not_found');
select pg_temp.back();
select pg_temp.snap();
select pg_temp.eq('M2 live shift now holds three confirmed', $q$select confirmed_count::text || '/' || waitlist_count::text from public.shifts where id = {live}$q$, '3/0');

select pg_temp.as_('t1');
select pg_temp.errs('M2 bulk_add_hours needs a reason', $q$select public.bulk_add_hours(gen_random_uuid(), array[{s5}]::uuid[], 1, ' ')$q$, 'reason_required');
select pg_temp.errs('M2 bulk_add_hours needs non-zero hours', $q$select public.bulk_add_hours(gen_random_uuid(), array[{s5}]::uuid[], 0, 'x')$q$, 'bad_hours');
select pg_temp.runj('BH', $q$select public.bulk_add_hours({b_hrs}, array[{s5},{s7},{to1},{s5}]::uuid[], 1.5, 'pilot test credit')::text$q$);
select pg_temp.eq('M2 bulk_add_hours applied', $q$select pg_temp.getj('BH') ->> 'applied'$q$, '2');
select pg_temp.eq('M2 bulk_add_hours skip reason', $q$select pg_temp.reasons('BH')$q$, 'person_not_found');
select pg_temp.eq('M2 hours were added', $q$select coalesce(sum(hours), 0)::text from public.hours_entries where person_id in ({s5}, {s7}) and voided_at is null$q$, '3.00');
select pg_temp.runj('UH', $q$select public.undo_batch({b_hrs}, 'nope')::text$q$);
select pg_temp.eq('M2 undo of add_hours reverted both', $q$select pg_temp.getj('UH') ->> 'reverted'$q$, '2');
select pg_temp.eq('M2 undo of add_hours voided the entries', $q$select count(*)::text from public.hours_entries where person_id in ({s5}, {s7}) and voided_at is null$q$, '0');

select pg_temp.errs('M2 bulk_remove needs a reason', $q$select public.bulk_remove(gen_random_uuid(), array[{g_live_s7}]::uuid[], '')$q$, 'reason_required');
select pg_temp.runj('BR', $q$select public.bulk_remove({b_rem}, array[{g_live_s7}, gen_random_uuid()]::uuid[], 'cleanup')::text$q$);
select pg_temp.eq('M2 bulk_remove applied', $q$select pg_temp.getj('BR') ->> 'applied'$q$, '1');
select pg_temp.eq('M2 bulk_remove skip reason', $q$select pg_temp.reasons('BR')$q$, 'signup_not_found');
select pg_temp.back();
select pg_temp.t('M9 bulk_remove records state, reason and actor', $q$select state = 'removed' and removed_reason = 'cleanup' and removed_by = {t1} and removed_at is not null from public.signups where id = {g_live_s7}$q$);
select pg_temp.eq('M2 removal freed a seat', $q$select confirmed_count::text from public.shifts where id = {live}$q$, '2');
select pg_temp.as_('t1');
select pg_temp.eq('M2 undo of remove reverted one', $q$select public.undo_batch({b_rem}, 'restore')::jsonb ->> 'reverted'$q$, '1');
select pg_temp.back();
select pg_temp.t('M2 undo reactivated the signup in its old seat', $q$select state = 'active' and slot = 'confirmed' and removed_reason is null and removed_by is null from public.signups where id = {g_live_s7}$q$);
select pg_temp.eq('M2 live shift back to three confirmed', $q$select confirmed_count::text from public.shifts where id = {live}$q$, '3');

-- ===================================================================== M10 kiosk

select pg_temp.as_('t1');
select pg_temp.runj('K', $q$select to_jsonb(k)::text from public.kiosk_code({live2}) k$q$);
select pg_temp.t('M10 kiosk_code is six characters', $q$select length(pg_temp.getj('K') ->> 'code') = 6$q$);
select pg_temp.t('M10 kiosk_code seconds_left is 0..30', $q$select (pg_temp.getj('K') ->> 'seconds_left')::int between 0 and 30$q$);
select pg_temp.t('M10 kiosk_code expires after now', $q$select (pg_temp.getj('K') ->> 'expires_at')::timestamptz > now()$q$);
select pg_temp.t('M10 kiosk_code returns server_now', $q$select (pg_temp.getj('K') ->> 'server_now') is not null$q$);
select pg_temp.runj('PC', $q$select to_jsonb(public.poster_code({live2}))::text$q$);
select pg_temp.eq('M10 poster_code is eight characters', $q$select length(pg_temp.getj('PC') #>> '{}')::text$q$, '8');
select pg_temp.errl('M10 teacher cannot read shift_secrets', $q$select count(*) from public.shift_secrets$q$, 'permission denied%');
select pg_temp.as_('to1');
select pg_temp.errs('M10 other school teacher gets no kiosk code', $q$select * from public.kiosk_code({live2})$q$, 'shift_not_found');
select pg_temp.errs('M10 other school teacher gets no poster code', $q$select public.poster_code({live2})$q$, 'shift_not_found');
select pg_temp.as_('s15');
select pg_temp.errs('M10 student refused kiosk_code', $q$select * from public.kiosk_code({live2})$q$, 'not_a_teacher');
select pg_temp.errs('M10 student refused poster_code', $q$select public.poster_code({live2})$q$, 'not_a_teacher');
select pg_temp.errl('M10 student cannot read shift_secrets', $q$select count(*) from public.shift_secrets$q$, 'permission denied%');
select pg_temp.eq('M10 check_in with the kiosk code works (method kiosk_code)', $q$select (public.check_in({live2}, pg_temp.getj('K') ->> 'code')).method$q$, 'kiosk_code');
select pg_temp.errs('M10 second check_in refused', $q$select public.check_in({live2}, pg_temp.getj('K') ->> 'code')$q$, 'already_checked_in');
select pg_temp.as_('p1');
select pg_temp.errs('M10 a wrong code is refused', $q$select public.check_in({live2}, 'ZZZZZZ')$q$, 'bad_code');
select pg_temp.eq('M10 poster code works in lowercase too (method poster_code)', $q$select (public.check_in({live2}, lower(pg_temp.getj('PC') #>> '{}'))).method$q$, 'poster_code');
select pg_temp.as_('s16');
select pg_temp.errs('M10 check_in without a signup', $q$select public.check_in({live2}, pg_temp.getj('K') ->> 'code')$q$, 'not_signed_up');
select pg_temp.errs('M10 check_in outside the window', $q$select public.check_in({fut}, pg_temp.getj('K') ->> 'code')$q$, 'outside_window');
select pg_temp.back();
select pg_temp.t('M3 kiosk_code check-in is not flagged', $q$select not needs_attention from public.sessions where signup_id = {g_live2_s15}$q$);
select pg_temp.t('M3 poster_code check-in is flagged', $q$select needs_attention and attention_reasons = array['poster_code'] from public.sessions where signup_id = {g_live2_p1}$q$);

-- ===================================================================== M11 kiosk prepared codes (ADR 0057)

select pg_temp.as_('t1');
select pg_temp.runj('KC', $q$select public.kiosk_codes({live2})::text$q$);
select pg_temp.eq('M11 kiosk_codes hands out the current window and two ahead', $q$select jsonb_array_length(pg_temp.getj('KC') -> 'codes')::text$q$, '3');
select pg_temp.eq('M11 kiosk_codes says the window is 30 seconds', $q$select pg_temp.getj('KC') ->> 'window_seconds'$q$, '30');
select pg_temp.t('M11 kiosk_codes first code is the kiosk_code of now', $q$select pg_temp.getj('KC') #>> '{codes,0,code}' = pg_temp.getj('K') ->> 'code'$q$);
select pg_temp.t('M11 kiosk_codes windows run back to back', $q$select (pg_temp.getj('KC') #>> '{codes,0,until}')::timestamptz = (pg_temp.getj('KC') #>> '{codes,1,from}')::timestamptz
  and (pg_temp.getj('KC') #>> '{codes,0,from}')::timestamptz <= now() and (pg_temp.getj('KC') #>> '{codes,0,until}')::timestamptz > now()$q$);
select pg_temp.t('M11 kiosk_codes opens before it starts and ends after', $q$select (pg_temp.getj('KC') ->> 'opens_at')::timestamptz <= (pg_temp.getj('KC') ->> 'starts_at')::timestamptz
  and (pg_temp.getj('KC') ->> 'starts_at')::timestamptz < (pg_temp.getj('KC') ->> 'ends_at')::timestamptz$q$);
select pg_temp.runj('OLD', $q$select to_jsonb(pg_temp.getj('KC') #>> '{codes,0,code}')::text$q$);
select pg_temp.runj('RK', $q$select public.rotate_kiosk_code({live2})::text$q$);
select pg_temp.t('M11 New code now changes the code', $q$select pg_temp.getj('RK') #>> '{codes,0,code}' <> (pg_temp.getj('OLD') #>> '{}')$q$);
select pg_temp.t('M11 New code now returns the fresh three', $q$select jsonb_array_length(pg_temp.getj('RK') -> 'codes') = 3$q$);
select pg_temp.back();
select pg_temp.eq('M11 the old screen code now fails scan_ticket', $q$select public.scan_ticket(pg_temp.getj('OLD') #>> '{}', '198.18.211.1'::inet, 'test-ua', 'ck_old') ->> 'error'$q$, 'bad_code');
select pg_temp.eq('M11 the fresh code still passes scan_ticket', $q$select public.scan_ticket(pg_temp.getj('RK') #>> '{codes,0,code}', '198.18.211.2'::inet, 'test-ua', 'ck_new') ->> 'ok'$q$, 'true');
select pg_temp.as_('t1');
select pg_temp.runj('PZ', $q$select public.set_kiosk_paused({live2}, true)::text$q$);
select pg_temp.eq('M12 pausing hands the screen no codes', $q$select jsonb_array_length(pg_temp.getj('PZ') -> 'codes')::text$q$, '0');
select pg_temp.eq('M12 pausing says paused', $q$select pg_temp.getj('PZ') ->> 'paused'$q$, 'true');
select pg_temp.eq('M12 kiosk_codes stays empty while paused', $q$select jsonb_array_length(public.kiosk_codes({live2}) -> 'codes')::text$q$, '0');
select pg_temp.back();
select pg_temp.eq('M12 the code shown before the pause now fails scan_ticket', $q$select public.scan_ticket(pg_temp.getj('RK') #>> '{codes,0,code}', '198.18.211.3'::inet, 'test-ua', 'ck_pz') ->> 'error'$q$, 'bad_code');
select pg_temp.as_('t1');
select pg_temp.runj('PR', $q$select public.set_kiosk_paused({live2}, false)::text$q$);
select pg_temp.eq('M12 resuming brings the three codes back', $q$select jsonb_array_length(pg_temp.getj('PR') -> 'codes')::text$q$, '3');
select pg_temp.eq('M12 resuming says not paused', $q$select pg_temp.getj('PR') ->> 'paused'$q$, 'false');
select pg_temp.back();
select pg_temp.eq('M12 a code from after the resume passes scan_ticket', $q$select public.scan_ticket(pg_temp.getj('PR') #>> '{codes,0,code}', '198.18.211.4'::inet, 'test-ua', 'ck_pr') ->> 'ok'$q$, 'true');
select pg_temp.eq('M12 the pre-pause code still fails after the resume', $q$select public.scan_ticket(pg_temp.getj('RK') #>> '{codes,0,code}', '198.18.211.5'::inet, 'test-ua', 'ck_pr2') ->> 'error'$q$, 'bad_code');
select pg_temp.as_('to1');
select pg_temp.errs('M11 other school teacher gets no codes', $q$select public.kiosk_codes({live2})$q$, 'shift_not_found');
select pg_temp.errs('M11 other school teacher cannot rotate', $q$select public.rotate_kiosk_code({live2})$q$, 'shift_not_found');
select pg_temp.errs('M12 other school teacher cannot pause', $q$select public.set_kiosk_paused({live2}, true)$q$, 'shift_not_found');
select pg_temp.as_('s15');
select pg_temp.errs('M11 student refused kiosk_codes', $q$select public.kiosk_codes({live2})$q$, 'not_a_teacher');
select pg_temp.errs('M11 student refused rotate_kiosk_code', $q$select public.rotate_kiosk_code({live2})$q$, 'not_a_teacher');
select pg_temp.errs('M12 student refused set_kiosk_paused', $q$select public.set_kiosk_paused({live2}, true)$q$, 'not_a_teacher');
select pg_temp.as_('t1');
select pg_temp.errs('M11 unknown shift', $q$select public.kiosk_codes(gen_random_uuid())$q$, 'shift_not_found');
select pg_temp.back();

-- ===================================================================== M5 door and officers

select pg_temp.as_('t1');
select pg_temp.t('M5 set_officer turns the flag on', $q$select (public.set_officer({s8}, true)).is_officer$q$);
select pg_temp.as_('s8');
select pg_temp.t('M5 is_officer() true for the officer', $q$select public.is_officer()$q$);
select pg_temp.errs('M5 officer cannot set officers', $q$select public.set_officer({s1}, true)$q$, 'not_a_teacher');
select pg_temp.as_door('s1');
select pg_temp.t('M5 is_officer() false for a plain student', $q$select not public.is_officer()$q$);
select pg_temp.errs('M5 non-officer refused on door_roster', $q$select * from public.door_roster({live})$q$, 'not_an_officer');
select pg_temp.errs('M5 non-officer refused on door_search', $q$select * from public.door_search({live}, 'Pilot')$q$, 'not_an_officer');
select pg_temp.errs('M5 non-officer refused on door_check_in', $q$select public.door_check_in({live}, {s5})$q$, 'not_an_officer');
select pg_temp.errs('M5 non-officer refused on door_add_walk_in', $q$select public.door_add_walk_in({live}, {s10})$q$, 'not_an_officer');
select pg_temp.back();
-- a waitlisted student on the full live shift
select pg_temp.su('live', 's19', 'waitlist');

select pg_temp.as_door('s8');
select pg_temp.eq('M5 officer door_roster lists the whole shift', $q$select count(*)::text from public.door_roster({live})$q$, '4');
select pg_temp.eq('M5 door_roster puts the waitlisted student last', $q$select slot from public.door_roster({live}) order by (slot = 'confirmed') limit 1$q$, 'waitlist');
select pg_temp.t('M5 door_search finds students by name (>= 2 chars)', $q$select count(*) >= 3 from public.door_search({live}, 'Pilot Student')$q$);
select pg_temp.eq('M5 door_search shows the signup slot', $q$select slot from public.door_search({live}, 'Student S5')$q$, 'confirmed');
select pg_temp.eq('M5 door_search finds a student without a signup', $q$select count(*)::text from public.door_search({live}, 'Student S10') where signup_id is null$q$, '1');
select pg_temp.eq('M5 door_search needs two characters', $q$select count(*)::text from public.door_search({live}, 'P')$q$, '0');
select pg_temp.t('M5 door_search never shows another school', $q$select not exists (select 1 from public.door_search({live}, 'Other School'))$q$);
select pg_temp.eq('M5 door_check_in method officer', $q$select (public.door_check_in({live}, {s5})).method$q$, 'officer');
select pg_temp.back();
select pg_temp.t('M5 officer check-in session is not flagged', $q$select not needs_attention and attention_reasons = '{}' from public.sessions where signup_id = {g_live_s5}$q$);
select pg_temp.as_door('s8');
select pg_temp.errs('M5 door_check_in twice', $q$select public.door_check_in({live}, {s5})$q$, 'already_checked_in');
select pg_temp.errs('M5 door_check_in without a signup', $q$select public.door_check_in({live}, {s10})$q$, 'not_signed_up');
select pg_temp.errs('M5 door_check_in for a waitlisted student', $q$select public.door_check_in({live}, {s19})$q$, 'waitlisted_cannot_attend');
select pg_temp.errs('M5 door action on a shift that is not today', $q$select public.door_check_in({fut}, {s1})$q$, 'shift_not_today');
select pg_temp.errs('M5 door_roster on a shift that is not today', $q$select * from public.door_roster({fut})$q$, 'shift_not_today');
select pg_temp.errs('M5 walk-in on a full shift', $q$select public.door_add_walk_in({live}, {s10})$q$, 'shift_full');
select pg_temp.as_door('to1');
select pg_temp.errs('M5 other school teacher cannot use T door', $q$select * from public.door_roster({live})$q$, 'shift_not_found');
select pg_temp.as_door('t1');
select pg_temp.eq('M5 teacher door_check_in (method officer)', $q$select (public.door_check_in({live}, {s7})).method$q$, 'officer');

-- the old door_* RPCs are closed to the API: a signed-in teacher cannot call them around the kiosk PIN
select pg_temp.as_('t1');
select pg_temp.errl('M5 teacher cannot call door_roster directly', $q$select * from public.door_roster({live})$q$, 'permission denied%');
select pg_temp.errl('M5 teacher cannot call door_search directly', $q$select * from public.door_search({live}, 'Pilot Student')$q$, 'permission denied%');
select pg_temp.errl('M5 teacher cannot call door_check_in directly', $q$select public.door_check_in({live}, {s5})$q$, 'permission denied%');
select pg_temp.errl('M5 teacher cannot call door_add_walk_in directly', $q$select public.door_add_walk_in({live}, {s10})$q$, 'permission denied%');
select pg_temp.errl('M5 teacher cannot call door_give_spot directly', $q$select public.door_give_spot({g_live_s5}, {g_live_s19})$q$, 'permission denied%');
select pg_temp.as_anon();
select pg_temp.errl('M5 anon cannot call door_check_in', $q$select public.door_check_in({live}, {s5})$q$, 'permission denied%');
select pg_temp.back();
select pg_temp.t('M5 only the PIN-checked and scan door RPCs stay open to signed-in callers',
  $q$select (select array_agg(p.proname::text order by p.proname) from pg_proc p
              where p.pronamespace = 'public'::regnamespace and p.proname like 'door\_%'
                and has_function_privilege('authenticated', p.oid, 'execute'))
            = array['door_check_in_name', 'door_scan', 'door_sync', 'door_type_name']$q$);

select pg_temp.as_('t1');
-- the teacher-run kiosk's typed name, behind the school kiosk PIN
select pg_temp.t('M5 teacher sets the kiosk PIN', $q$select public.set_kiosk_pin('2468')$q$);
select pg_temp.eq('M5 door_type_name refuses a wrong PIN', $q$select public.door_type_name({live}, '1111', '') ->> 'error'$q$, 'bad_pin');
select pg_temp.eq('M5 door_type_name with the PIN and no query unlocks with no names', $q$select (public.door_type_name({live}, '2468', ''))::text$q$, '{"ok": true, "results": []}');
select pg_temp.eq('M5 door_type_name needs two characters', $q$select jsonb_array_length(public.door_type_name({live}, '2468', 'P') -> 'results')::text$q$, '0');
select pg_temp.eq('M5 door_type_name finds a pending name as First L.', $q$select public.door_type_name({live}, '2468', 'Student S6') -> 'results' -> 0 ->> 'display_name'$q$, 'Pilot S.');
select pg_temp.eq('M5 door_type_name leaves out the checked in and the waitlisted', $q$select jsonb_array_length(public.door_type_name({live}, '2468', 'Student S5') -> 'results') + jsonb_array_length(public.door_type_name({live}, '2468', 'Student S19') -> 'results')$q$, '0');
select pg_temp.eq('M5 door_type_name returns five at most', $q$select (jsonb_array_length(public.door_type_name({live}, '2468', 'Pilot') -> 'results') <= 5)::text$q$, 'true');
select pg_temp.eq('M5 door_check_in_name refuses a wrong PIN', $q$select public.door_check_in_name({live}, '1111', {s6}) ->> 'error'$q$, 'bad_pin');
select pg_temp.eq('M5 door_check_in_name checks in with the PIN', $q$select (public.door_check_in_name({live}, '2468', {s6}))::text$q$, '{"ok": true}');
select pg_temp.eq('M5 door_check_in_name returns door codes', $q$select public.door_check_in_name({live}, '2468', {s6}) ->> 'error'$q$, 'already_checked_in');
select pg_temp.eq('M5 fifth wrong PIN is still bad_pin', $q$select string_agg(public.door_type_name({live}, '0000', '') ->> 'error', ',') from generate_series(1, 3)$q$, 'bad_pin,bad_pin,bad_pin');
select pg_temp.eq('M5 five wrong PINs lock even the right one', $q$select public.door_type_name({live}, '2468', '') ->> 'error'$q$, 'locked');
select pg_temp.as_('s1');
select pg_temp.errs('M5 a student cannot call door_type_name', $q$select public.door_type_name({live}, '2468', 'Pilot')$q$, 'not_an_officer');
select pg_temp.back();
delete from public.sessions where signup_id = pg_temp.f('g_live_s6');
delete from public.officer_actions where signup_id = pg_temp.f('g_live_s6');
delete from public.scan_attempts where kind = 'pin';
select pg_temp.as_('t1');

-- capacity raised, walk-in succeeds
select pg_temp.back();
update public.shifts set capacity = 4 where id = pg_temp.f('live');
select pg_temp.as_door('s8');
select pg_temp.runj('W', $q$select to_jsonb(public.door_add_walk_in({live}, {s10}))::text$q$);
select pg_temp.eq('M5 walk-in session method', $q$select pg_temp.getj('W') ->> 'method'$q$, 'officer');
select pg_temp.eq('M5 walk-in session attention_reasons', $q$select (pg_temp.getj('W') -> 'attention_reasons')::text$q$, '["walk_in"]');
select pg_temp.eq('M5 walk-in session needs_attention', $q$select pg_temp.getj('W') ->> 'needs_attention'$q$, 'true');
select pg_temp.errs('M5 walk-in again', $q$select public.door_add_walk_in({live}, {s10})$q$, 'already_signed_up');
select pg_temp.errs('M5 give_spot from a checked-in student', $q$select public.door_give_spot({g_live_s5}, {g_live_s19})$q$, 'already_checked_in');
select pg_temp.back();
select pg_temp.snap();
select pg_temp.as_door('s8');
select pg_temp.errs('M5 give_spot to someone not waitlisted', $q$select public.door_give_spot({g_live_s6}, {g_live_s7})$q$, 'not_waitlisted');
select pg_temp.eq('M5 door_give_spot promotes the named student', $q$select (public.door_give_spot({g_live_s6}, {g_live_s19})).slot$q$, 'confirmed');
select pg_temp.back();
select pg_temp.t('M5 give_spot removes the no-show with reason and actor', $q$select state = 'removed' and removed_reason = 'no-show, spot given at the door' and removed_by = {s8} from public.signups where id = {g_live_s6}$q$);
select pg_temp.t('M5 give_spot stamps the promotion', $q$select slot = 'confirmed' and promoted_at is not null from public.signups where id = {g_live_s19}$q$);
select pg_temp.eq('M5 live shift counts after the door actions', $q$select confirmed_count::text || '/' || waitlist_count::text from public.shifts where id = {live}$q$, '4/0');

-- the officer log
select pg_temp.eq('M5 every officer action is logged (check_in, walk_in, give_spot)', $q$select string_agg(action, ',' order by action) from public.officer_actions where actor_id = {s8}$q$, 'check_in,give_spot,walk_in');
select pg_temp.eq('M5 officer rows start unreviewed', $q$select count(*)::text from public.officer_actions where actor_id = {s8} and reviewed_at is null$q$, '3');
select pg_temp.t('M5 teacher row is auto-reviewed', $q$select reviewed_by = {t1} and reviewed_at is not null from public.officer_actions where actor_id = {t1}$q$);
select pg_temp.t('M5 give_spot row names both students', $q$select person_id = {s6} and detail ->> 'to_person_id' = {s19}::text from public.officer_actions where action = 'give_spot' and actor_id = {s8}$q$);
select pg_temp.as_('s8');
select pg_temp.eq('M5 officer reads only their own log rows', $q$select count(*)::text from public.officer_actions$q$, '3');
select pg_temp.as_('s1');
select pg_temp.eq('M5 a plain student reads no log rows', $q$select count(*)::text from public.officer_actions$q$, '0');
select pg_temp.as_('t1');
select pg_temp.eq('M5 teacher reads the school log', $q$select count(*)::text from public.officer_actions$q$, '4');
select pg_temp.eq('M5 review_officer_actions marks the officer rows', $q$select public.review_officer_actions(array(select id from public.officer_actions where actor_id = {s8}))::text$q$, '3');
select pg_temp.eq('M5 reviewing twice marks nothing', $q$select public.review_officer_actions(array(select id from public.officer_actions where actor_id = {s8}))::text$q$, '0');
select pg_temp.back();
select pg_temp.eq('M5 officer rows are now reviewed by the teacher', $q$select count(*)::text from public.officer_actions where actor_id = {s8} and reviewed_by = {t1}$q$, '3');
select pg_temp.as_('s8');
select pg_temp.errs('M5 officer cannot mark reviews', $q$select public.review_officer_actions(array[gen_random_uuid()])$q$, 'not_a_teacher');

-- M3: bulk review on the live shift skips the walk-in, then applies it with include_flagged
select pg_temp.as_('t1');
select pg_temp.runj('BL1', $q$select public.bulk_review({b_bl1}, array[{g_live_s5},{g_live_s10}]::uuid[], true)::text$q$);
select pg_temp.eq('M3 live bulk_review applied the unflagged check-in', $q$select pg_temp.getj('BL1') ->> 'applied'$q$, '1');
select pg_temp.t('M3 live bulk_review skipped the walk-in as needs_attention',
  $q$select exists (select 1 from jsonb_array_elements(pg_temp.getj('BL1') -> 'skipped') e
                     where e ->> 'id' = {g_live_s10}::text and e ->> 'reason' = 'needs_attention')$q$);
select pg_temp.runj('BL2', $q$select public.bulk_review({b_bl2}, array[{g_live_s10}]::uuid[], true, true)::text$q$);
select pg_temp.eq('M3 a new batch with include_flagged applies the walk-in', $q$select pg_temp.getj('BL2') ->> 'applied'$q$, '1');
select pg_temp.back();
select pg_temp.t('M3 walk-in flag cleared by the review', $q$select not needs_attention and 'walk_in' = any (attention_reasons) from public.sessions where signup_id = {g_live_s10}$q$);

-- demoted officer is refused
select pg_temp.as_('t1');
select pg_temp.t('M5 set_officer turns the flag off', $q$select not (public.set_officer({s8}, false)).is_officer$q$);
select pg_temp.as_door('s8');
select pg_temp.t('M5 demoted officer is no longer an officer', $q$select not public.is_officer()$q$);
select pg_temp.errs('M5 demoted officer refused on door_roster', $q$select * from public.door_roster({live})$q$, 'not_an_officer');
select pg_temp.errs('M5 demoted officer refused on door_check_in', $q$select public.door_check_in({live}, {s5})$q$, 'not_an_officer');

-- ===================================================================== M4 outcomes and disputes

select pg_temp.as_('s14');
select pg_temp.eq('M4 outcome waiting before any review', $q$select outcome from public.my_shift_outcomes where signup_id = {g_pastA_s14}$q$, 'waiting');
select pg_temp.t('M4 can_dispute on a finished confirmed shift', $q$select can_dispute from public.my_shift_outcomes where signup_id = {g_pastA_s14}$q$);
select pg_temp.t('M4 cannot dispute a shift that has not started', $q$select not can_dispute from public.my_shift_outcomes where signup_id = {g_fut3_s14}$q$);
select pg_temp.eq('M4 outcomes show only own signups', $q$select count(*)::text from public.my_shift_outcomes where signup_id = {g_past_s3}$q$, '0');
select pg_temp.errs('M4 dispute before the shift starts', $q$select public.dispute_signup({g_fut3_s14})$q$, 'shift_not_started');
select pg_temp.errs('M4 dispute someone else''s signup', $q$select public.dispute_signup({g_past_s3})$q$, 'signup_not_found');
select pg_temp.runj('D', $q$select to_jsonb(public.dispute_signup({g_pastA_s14}, 'I was there'))::text$q$);
select pg_temp.eq('M4 dispute hours equal the shift length (actual rule, no session)', $q$select pg_temp.getj('D') ->> 'hours'$q$, '1.00');
select pg_temp.t('M4 dispute description starts with This is wrong:', $q$select (pg_temp.getj('D') ->> 'description') like 'This is wrong: Pilot Actual Event on %' and (pg_temp.getj('D') ->> 'description') like '% - I was there'$q$);
select pg_temp.eq('M4 dispute starts pending', $q$select pg_temp.getj('D') ->> 'status'$q$, 'pending');
select pg_temp.t('M4 dispute is linked to the signup', $q$select (pg_temp.getj('D') ->> 'signup_id') = {g_pastA_s14}::text$q$);
select pg_temp.errs('M4 second dispute refused', $q$select public.dispute_signup({g_pastA_s14})$q$, 'already_disputed');
select pg_temp.t('M4 outcome view shows the dispute and no second chance', $q$select dispute_id is not null and dispute_status = 'pending' and not can_dispute from public.my_shift_outcomes where signup_id = {g_pastA_s14}$q$);
select pg_temp.as_('s1');
select pg_temp.errs('M4 dispute of an already credited signup', $q$select public.dispute_signup({g_past_s1})$q$, 'already_credited');
select pg_temp.eq('M4 credited outcome carries the hours', $q$select outcome || '/' || hours_credited::text || '/' || can_dispute::text from public.my_shift_outcomes where signup_id = {g_past_s1}$q$, 'credited/2.00/false');
select pg_temp.as_('s4');
select pg_temp.errs('M4 waitlisted student cannot dispute', $q$select public.dispute_signup({g_past_s4})$q$, 'waitlisted_cannot_attend');
select pg_temp.t('M4 waitlisted student cannot dispute (view)', $q$select not can_dispute from public.my_shift_outcomes where signup_id = {g_past_s4}$q$);
select pg_temp.as_('s18');
select pg_temp.eq('M4 absent outcome', $q$select outcome from public.my_shift_outcomes where signup_id = {g_past2_s18}$q$, 'absent');
select pg_temp.as_('t1');
select pg_temp.errs('M4 teacher cannot dispute', $q$select public.dispute_signup({g_pastA_s14})$q$, 'not_a_student');
select pg_temp.back();
select pg_temp.put('req_s14', (select id from public.hours_requests where signup_id = pg_temp.f('g_pastA_s14')));
select pg_temp.as_('t1');
select pg_temp.eq('M4 approving a dispute', $q$select (public.review_hours_request({req_s14}, true)).status$q$, 'approved');
select pg_temp.back();
select pg_temp.t('M4 approval credits the ledger with the signup id', $q$select count(*) = 1 and bool_and(signup_id = {g_pastA_s14} and request_id = {req_s14} and hours = 1) from public.hours_entries where signup_id = {g_pastA_s14} and kind = 'request' and voided_at is null$q$);
select pg_temp.eq('M4 approval marks the signup present', $q$select review_status from public.signups where id = {g_pastA_s14}$q$, 'present');
select pg_temp.as_('s14');
select pg_temp.eq('M4 outcome turns credited with the hours', $q$select outcome || '/' || hours_credited::text || '/' || dispute_status || '/' || can_dispute::text from public.my_shift_outcomes where signup_id = {g_pastA_s14}$q$, 'credited/1.00/approved/false');

-- ===================================================================== M7 leaderboard

select pg_temp.back();
select pg_temp.as_('s1');
select pg_temp.t('M7 student sees their own school by display label, never the full name', $q$select count(*) >= 15 and bool_and(full_name like 'Pilot %.' and full_name not like '%Student%') from public.leaderboard()$q$);
select pg_temp.t('M7 student never sees the other school', $q$select not exists (select 1 from public.leaderboard() where full_name like 'Other%')$q$);
select pg_temp.t('M7 disabled students are not listed', $q$select not exists (select 1 from public.leaderboard() where person_id = {x1})$q$);
select pg_temp.eq('M7 hours are current-term (s1)', $q$select hours::text from public.leaderboard() where person_id = {s1}$q$, '2.00');
select pg_temp.eq('M7 Fall-only student shows 0', $q$select hours::text from public.leaderboard() where person_id = {s9}$q$, '0.00');
select pg_temp.eq('M7 grade filter', $q$select count(*)::text from public.leaderboard(12::smallint)$q$, '1');
select pg_temp.eq('M7 ranking puts the most hours first', $q$select person_id = {s13} from public.leaderboard() order by rank limit 1$q$, 'true');
select pg_temp.as_('stranger');
select pg_temp.eq('M7 stranger auth user sees no rows', $q$select count(*)::text from public.leaderboard()$q$, '0');
select pg_temp.as_('x1');
select pg_temp.eq('M7 disabled student sees no rows', $q$select count(*)::text from public.leaderboard()$q$, '0');
select pg_temp.as_anon();
select pg_temp.errl('M7 anon is refused', $q$select count(*) from public.leaderboard()$q$, 'permission denied%');
select pg_temp.as_('to1');
select pg_temp.eq('M7 other school teacher sees only their own school', $q$select count(*)::text from public.leaderboard()$q$, '1');
select pg_temp.t('M7 other school teacher sees none of the T names', $q$select not exists (select 1 from public.leaderboard() where full_name like 'Pilot Student %')$q$);
select pg_temp.back();

-- ===================================================================== M6 texts (fake 555 numbers, nothing is ever sent)

select pg_temp.back();
select pg_temp.eq('M6 _sms_clean drops characters outside the allowed set', $q$select public._sms_clean('Hi é there <3 ok', 40)$q$, 'Hi  there 3 ok');
select pg_temp.eq('M6 _sms_clean caps the length', $q$select length(public._sms_clean(repeat('a', 100), 40))::text$q$, '40');
select pg_temp.eq('M6 reminder template',
  $q$select public._sms_body('reminder', 'Pilot Fixed Event', pg_temp.lt(10), pg_temp.lt(12), 'America/Los_Angeles', 'Gym')$q$,
  'Gatsby: Pilot Fixed Event starts at 10:00 AM in Gym.');
select pg_temp.eq('M6 reminder template without a place or title',
  $q$select public._sms_body('reminder', null, pg_temp.lt(10), pg_temp.lt(12), 'America/Los_Angeles', null)$q$,
  'Gatsby: your shift starts at 10:00 AM.');
select pg_temp.t('M6 promoted template',
  $q$select public._sms_body('promoted', 'Pilot Fixed Event', pg_temp.lt(10), pg_temp.lt(12), 'America/Los_Angeles', 'Gym')
     like 'Gatsby: you are in for Pilot Fixed Event on % at 10:00 AM in Gym. A spot opened up.'$q$);
select pg_temp.t('M6 shift_changed template',
  $q$select public._sms_body('shift_changed', 'Pilot Fixed Event', pg_temp.lt(10), pg_temp.lt(12), 'America/Los_Angeles', 'Gym')
     like 'Gatsby: Pilot Fixed Event is now % at 10:00 AM in Gym.'$q$);

-- reminders (ADR 0020): 30 minutes before the shift, opted-in confirmed signups only, once each
update public.outbound_messages set status = 'canceled' where school_id = pg_temp.f('T');
select public.enqueue_reminders((pg_temp.today() + 1 + time '09:20') at time zone 'America/Los_Angeles');
select pg_temp.eq('M6 no reminders more than 30 minutes ahead', $q$select count(*)::text from public.outbound_messages where school_id = {T} and kind = 'reminder'$q$, '0');
select public.enqueue_reminders((pg_temp.today() + 1 + time '09:30') at time zone 'America/Los_Angeles');
select pg_temp.t('M6 reminders go to opted-in confirmed signups only',
  $q$select count(*) = 2 and bool_and(person_id in ({r1}, {r4})) from public.outbound_messages where school_id = {T} and kind = 'reminder'$q$);
select public.enqueue_reminders((pg_temp.today() + 1 + time '09:45') at time zone 'America/Los_Angeles');
select pg_temp.eq('M6 reminders are once per signup', $q$select count(*)::text from public.outbound_messages where school_id = {T} and kind = 'reminder'$q$, '2');
select pg_temp.eq('M6 reminder body', $q$select body from public.outbound_messages where person_id = {r1} and kind = 'reminder'$q$,
  'Gatsby: Pilot Fixed Event starts at 10:00 AM in Gym.');
select pg_temp.t('M6 reminder expires at the shift start', $q$select m.expires_at = s.starts_at from public.outbound_messages m join public.shifts s on s.id = m.shift_id where m.person_id = {r1} and m.kind = 'reminder'$q$);
select pg_temp.t('M6 reminder is due 30 minutes before the shift', $q$select m.send_after = s.starts_at - interval '30 minutes' from public.outbound_messages m join public.shifts s on s.id = m.shift_id where m.person_id = {r1} and m.kind = 'reminder'$q$);

-- promotion text when a waitlisted student gets a spot
select pg_temp.as_('t1');
select pg_temp.eq('M6 teacher removes r2 (promotes r3)', $q$select (public.remove_signup({g_rem_r2}, 'pilot test')).state$q$, 'removed');
select pg_temp.back();
select pg_temp.eq('M6 r3 moved off the waitlist', $q$select slot from public.signups where id = {g_rem_r3}$q$, 'confirmed');
select pg_temp.t('M6 promoted text queued for r3',
  $q$select count(*) = 1 and bool_and(body like 'Gatsby: you are in for Pilot Fixed Event on % at 10:00 AM in Gym. A spot opened up.' and status = 'queued') from public.outbound_messages where person_id = {r3} and kind = 'promoted'$q$);

-- a moved shift sends one update per confirmed opted-in signup, refreshed on a second move
select pg_temp.errs('M6 move the rem shift',
  $q$update public.shifts set starts_at = (pg_temp.today() + 1 + time '10:30') at time zone 'America/Los_Angeles', ends_at = (pg_temp.today() + 1 + time '12:30') at time zone 'America/Los_Angeles' where id = {rem}$q$, null);
select pg_temp.t('M6 shift_changed queued for r1 r3 r4 only',
  $q$select count(*) = 3 and bool_and(person_id in ({r1}, {r3}, {r4}) and body like 'Gatsby: Pilot Fixed Event is now % at 10:30 AM in Gym.') from public.outbound_messages where shift_id = {rem} and kind = 'shift_changed' and status = 'queued'$q$);
select pg_temp.errs('M6 move the rem shift again',
  $q$update public.shifts set starts_at = (pg_temp.today() + 1 + time '10:45') at time zone 'America/Los_Angeles', ends_at = (pg_temp.today() + 1 + time '12:45') at time zone 'America/Los_Angeles' where id = {rem}$q$, null);
select pg_temp.t('M6 a second move rewrites the queued update instead of adding one',
  $q$select count(*) = 3 and bool_and(body like '% at 10:45 AM in Gym.') from public.outbound_messages where shift_id = {rem} and kind = 'shift_changed' and status = 'queued'$q$);
select pg_temp.errs('M6 new place on the Hall event', $q$update public.events set location = 'Annex' where id = {evL}$q$, null);
select pg_temp.t('M6 a new place texts the signup (m3)', $q$select count(*) = 1 and bool_and(body like '% in Annex.') from public.outbound_messages where person_id = {m3} and kind = 'shift_changed'$q$);

-- the sender: claim gating (confirmed number, 8am to 8pm, expiry)
update public.outbound_messages set send_after = pg_temp.lt(1) - interval '1 day' where school_id = pg_temp.f('T');
select pg_temp.t('M6 claim_messages skips numbers that are not confirmed',
  $q$select count(*) = 0 from public.claim_messages(1000, pg_temp.lt(18, 30)) where phone like '+141555501%'$q$);
select pg_temp.errs('M6 confirm r4 phone', $q$select public.confirm_sms_phone({r4})$q$, null);
select pg_temp.t('M6 claim_messages holds texts outside 8am to 8pm',
  $q$select count(*) = 0 from public.claim_messages(1000, pg_temp.lt(22)) where phone like '+141555501%'$q$);
select pg_temp.t('M6 claim_messages hands out the confirmed number (2 texts for r4)',
  $q$select count(*) = 2 and bool_and(phone = '+14155550144') from public.claim_messages(1000, pg_temp.lt(18, 30)) where phone like '+141555501%'$q$);
select pg_temp.eq('M6 claimed texts are sending', $q$select string_agg(distinct status, ',') from public.outbound_messages where person_id = {r4}$q$, 'sending');
select pg_temp.t('M6 claim is not repeated', $q$select count(*) = 0 from public.claim_messages(1000, pg_temp.lt(18, 30)) where phone like '+141555501%'$q$);
select pg_temp.errs('M6 finish_message ok', $q$select public.finish_message((select id from public.outbound_messages where person_id = {r4} and kind = 'reminder'), true, 'prov-1', null)$q$, null);
select pg_temp.eq('M6 sent text is marked sent', $q$select status || '/' || provider_id from public.outbound_messages where person_id = {r4} and kind = 'reminder'$q$, 'sent/prov-1');
select pg_temp.errs('M6 finish_message failure', $q$select public.finish_message((select id from public.outbound_messages where person_id = {r4} and kind = 'shift_changed'), false, null, 'boom')$q$, null);
select pg_temp.t('M6 a failed text is requeued with a delay',
  $q$select status = 'queued' and error = 'boom' and attempts = 1 and send_after > now() + interval '4 minutes' from public.outbound_messages where person_id = {r4} and kind = 'shift_changed'$q$);
update public.outbound_messages set expires_at = pg_temp.lt(8) where person_id = pg_temp.f('m3');
select count(*) from public.claim_messages(1000, pg_temp.lt(18, 30)) where phone = 'none';
select pg_temp.t('M6 an expired text is canceled, not sent', $q$select status = 'canceled' and error = 'expired' from public.outbound_messages where person_id = {m3}$q$);

-- settings: texts off holds and cancels the queue; on again restores one text per signup and kind
update public.outbound_messages set status = 'queued', error = null, expires_at = null, send_after = pg_temp.lt(1) - interval '1 day' where person_id = pg_temp.f('r4') and kind = 'shift_changed';
select pg_temp.as_('t1');
select pg_temp.errs('M6 texts off', $q$select public.update_school_setting('feature.texts', 'false'::jsonb)$q$, null);
select pg_temp.back();
select pg_temp.t('M6 texts off cancels the queue', $q$select count(*) = 0 from public.outbound_messages where school_id = {T} and status = 'queued'$q$);
select pg_temp.eq('M6 texts off marks what it canceled', $q$select error from public.outbound_messages where person_id = {r4} and kind = 'shift_changed'$q$, 'texts_off');
update public.outbound_messages set status = 'queued', error = null where person_id = pg_temp.f('r4') and kind = 'shift_changed' and status = 'canceled' and error = 'texts_off';
select pg_temp.t('M6 claim_messages hands out nothing while texts are off',
  $q$select count(*) = 0 from public.claim_messages(1000, pg_temp.lt(18, 30)) where phone like '+141555501%'$q$);
update public.outbound_messages set status = 'canceled', error = 'texts_off' where person_id = pg_temp.f('r4') and kind = 'shift_changed' and status = 'queued';
-- an off, on, off, on cycle leaves two canceled copies of one key; only the newest may come back
insert into public.outbound_messages (school_id, person_id, signup_id, kind, body, status, error, send_after, created_at)
  select school_id, person_id, signup_id, kind, body, 'canceled', 'texts_off', send_after, created_at - interval '1 hour'
    from public.outbound_messages where person_id = pg_temp.f('r4') and kind = 'shift_changed' and status = 'canceled' and error = 'texts_off' limit 1;
select pg_temp.as_('t1');
select pg_temp.errs('M6 texts on after repeated cycles', $q$select public.update_school_setting('feature.texts', 'true'::jsonb)$q$, null);
select pg_temp.back();
select pg_temp.eq('M6 texts on restores only the newest canceled copy',
  $q$select count(*)::text from public.outbound_messages where person_id = {r4} and kind = 'shift_changed' and status = 'queued'$q$, '1');
select pg_temp.t('M6 claim_messages hands out again once texts are on',
  $q$select count(*) = 1 from public.claim_messages(1000, pg_temp.lt(18, 30)) where phone like '+141555501%'$q$);

-- teacher message to a shift
select pg_temp.as_('s1');
select pg_temp.errs('M6 student cannot message a shift', $q$select public.message_shift({rem}, 'Hello')$q$, 'not_a_teacher');
select pg_temp.as_('t1');
select pg_temp.errs('M6 message too long', $q$select public.message_shift({rem}, repeat('a', 161))$q$, 'message_too_long');
select pg_temp.errs('M6 message with disallowed characters', $q$select public.message_shift({rem}, 'Hi <b>')$q$, 'message_chars');
select pg_temp.errs('M6 message to a finished shift', $q$select public.message_shift({past}, 'Hello')$q$, 'shift_ended');
select pg_temp.errs('M6 message to a missing shift', $q$select public.message_shift(gen_random_uuid(), 'Hello')$q$, 'shift_not_found');
select pg_temp.eq('M6 teacher message reaches the opted-in confirmed students (r1 r3 r4)', $q$select public.message_shift({rem}, 'Bring a water bottle')::text$q$, '3');
select pg_temp.eq('M6 teacher message to dis reaches d1 only', $q$select public.message_shift({dis}, 'Bring water')::text$q$, '1');
select pg_temp.as_('to1');
select pg_temp.errs('M6 other school teacher cannot message the shift', $q$select public.message_shift({rem}, 'Hello')$q$, 'shift_not_found');
select pg_temp.back();
select pg_temp.t('M6 shift note records who sent it', $q$select count(*) = 3 and bool_and(created_by = {t1}) from public.outbound_messages where shift_id = {rem} and kind = 'shift_note'$q$);

-- STOP
select pg_temp.eq('M6 STOP reply', $q$select public.sms_inbound('+14155550141', ' stop ')$q$, 'stop');
select pg_temp.t('M6 STOP deletes the number and keeps only a hash', $q$select not exists (select 1 from public.person_sms where person_id = {r1}) and (select count(*) from public.sms_stops) = 1$q$);
select pg_temp.eq('M6 STOP cancels every queued text for that number', $q$select count(*)::text from public.outbound_messages where person_id = {r1} and status = 'queued'$q$, '0');
select pg_temp.t('M6 STOP canceled them as opted_out', $q$select count(*) >= 3 and bool_and(error = 'opted_out') from public.outbound_messages where person_id = {r1} and status = 'canceled'$q$);
select pg_temp.eq('M6 an opted-out student gets no new text', $q$select public._enqueue_sms({r1}, 'shift_note', {rem}, {g_rem_r1}, 'hello', null)::text$q$, 'false');
select pg_temp.errs('M6 confirm r1 phone', $q$select public.confirm_sms_phone({r1})$q$, null);
select pg_temp.t('M6 claim_messages never hands out an opted-out number',
  $q$select count(*) = 0 from public.claim_messages(1000, pg_temp.lt(18, 30)) where phone = '+14155550141'$q$);
select pg_temp.eq('M6 HELP reply', $q$select public.sms_inbound('+14155550141', 'help')$q$, 'help');
select pg_temp.eq('M6 other reply', $q$select public.sms_inbound('+14155550141', 'thanks')$q$, 'other');
select pg_temp.eq('M6 START reply', $q$select public.sms_inbound('+14155550141', 'START')$q$, 'start');
select pg_temp.t('M6 START clears the hash and brings nothing back', $q$select not exists (select 1 from public.person_sms where person_id = {r1}) and not exists (select 1 from public.sms_stops)$q$);
select pg_temp.eq('M6 STOP for an unknown number is harmless', $q$select public.sms_inbound('+14155559999', 'STOP')$q$, 'stop');

-- disabling a student cancels their texts and frees their spot
select pg_temp.eq('M6 d1 has a queued teacher note', $q$select count(*)::text from public.outbound_messages where person_id = {d1} and status = 'queued'$q$, '1');
select pg_temp.errs('M9 disable d1', $q$update public.people set status = 'disabled' where id = {d1}$q$, null);
select pg_temp.eq('M9 disabled student has no queued texts', $q$select count(*)::text from public.outbound_messages where person_id = {d1} and status = 'queued'$q$, '0');
select pg_temp.t('M9 disabled student left the shift with a reason',
  $q$select state = 'removed' and removed_reason = 'account disabled' and removed_by is null from public.signups where id = {g_dis_d1}$q$);
select pg_temp.eq('M9 the waitlist is promoted when a disabled student leaves', $q$select slot from public.signups where id = {g_dis_d2}$q$, 'confirmed');
select pg_temp.t('M9 past hours stay in the ledger after a disable', $q$select count(*) >= 1 from public.hours_entries where person_id = {d1} and voided_at is null$q$);

-- consent and privacy
select pg_temp.as_('na');
select pg_temp.eq('M6 set_sms_opt_in normalises a 10-digit US number', $q$select (public.set_sms_opt_in('(415) 555-0177')).phone$q$, '+14155550177');
select pg_temp.errs('M6 set_sms_opt_in refuses junk', $q$select public.set_sms_opt_in('abc')$q$, 'bad_phone');
select pg_temp.back();
select pg_temp.t('M6 opt-in stores source and version and starts unconfirmed',
  $q$select sms_opt_in_at is not null and sms_opt_in_source = 'hours_tab' and sms_consent_version = 'v1' and phone_confirmed_at is null from public.person_sms where person_id = {na}$q$);
select pg_temp.eq('M6 queue a text for na', $q$select public._enqueue_sms({na}, 'shift_note', {near}, {g_near_na}, 'hello na', null)::text$q$, 'true');
select pg_temp.as_('na');
select pg_temp.errs('M6 sms_opt_out', $q$select public.sms_opt_out()$q$, null);
select pg_temp.back();
select pg_temp.t('M6 opting out in the app deletes the number and cancels the queue',
  $q$select not exists (select 1 from public.person_sms where person_id = {na})
        and (select count(*) from public.outbound_messages where person_id = {na} and status = 'canceled' and error = 'opted_out') = 1$q$);
select pg_temp.as_('t1');
select pg_temp.errs('M6 staff can enter their own number (ADR 0020)', $q$select public.set_sms_opt_in('4155550188')$q$, null);
select pg_temp.eq('M6 teacher reads no one else''s person_sms (phones are private)', $q$select count(*)::text from public.person_sms where person_id <> {t1}$q$, '0');
select pg_temp.eq('M6 teacher sees opted_in true for r3', $q$select opted_in::text from public.sms_status() where person_id = {r3}$q$, 'true');
select pg_temp.eq('M6 teacher sees opted_in false for r2 (no number)', $q$select opted_in::text from public.sms_status() where person_id = {r2}$q$, 'false');
select pg_temp.eq('M6 teacher sees opted_in false for na (opted out)', $q$select opted_in::text from public.sms_status() where person_id = {na}$q$, 'false');
select pg_temp.eq('M6 sms_status never leaks a phone column', $q$select count(*)::text from information_schema.columns where table_name = 'sms_status' and column_name = 'phone'$q$, '0');
select pg_temp.t('M6 teacher reads the school texts', $q$select count(*) > 5 from public.outbound_messages$q$);
select pg_temp.as_('r3');
select pg_temp.t('M6 student reads only their own number', $q$select count(*) = 1 and bool_and(phone = '+14155550143') from public.person_sms$q$);
select pg_temp.t('M6 student reads only their own texts', $q$select count(*) > 0 and bool_and(person_id = {r3}) from public.outbound_messages$q$);
select pg_temp.errl('M6 student cannot call claim_messages', $q$select * from public.claim_messages()$q$, 'permission denied%');
select pg_temp.errl('M6 student cannot call sms_inbound', $q$select public.sms_inbound('+14155550143', 'STOP')$q$, 'permission denied%');
select pg_temp.as_('to1');
select pg_temp.eq('M6 other school teacher sees no T texts', $q$select count(*)::text from public.outbound_messages where school_id = {T}$q$, '0');
select pg_temp.eq('M6 other school teacher sees no T opt-ins', $q$select count(*)::text from public.sms_status() where person_id = {r3}$q$, '0');
select pg_temp.as_anon();
select pg_temp.errl('M6 anon cannot call sms_status', $q$select * from public.sms_status()$q$, 'permission denied%');
select pg_temp.back();

-- ===================================================================== M9 cascades, promotion cutoff, clashes

select pg_temp.as_('fa');
select pg_temp.putq('sg1', $q$select (public.sign_up({fut}, {b_abs})).id$q$);
select pg_temp.eq('M9 first student takes the only spot', $q$select slot from public.signups where id = {sg1}$q$, 'confirmed');
select pg_temp.t('M9 sign_up is idempotent on the request id', $q$select (public.sign_up({fut}, {b_abs})).id = {sg1}$q$);
select pg_temp.errs('M9 second request id while signed up', $q$select public.sign_up({fut})$q$, 'already_signed_up');
select pg_temp.as_('fb');
select pg_temp.putq('sg2', $q$select (public.sign_up({fut})).id$q$);
select pg_temp.as_('fc');
select pg_temp.putq('sg3', $q$select (public.sign_up({fut})).id$q$);
select pg_temp.as_('o1');
select pg_temp.errs('M9 other school student cannot sign up', $q$select public.sign_up({fut})$q$, 'shift_not_found');
select pg_temp.as_('t1');
select pg_temp.errs('M9 staff cannot take a students-only shift (ADR 0026)', $q$select public.sign_up({fut})$q$, 'wrong_audience');
select pg_temp.back();
select pg_temp.eq('M9 waitlist order is first come', $q$select string_agg(slot, ',' order by seq) from public.signups where shift_id = {fut}$q$, 'confirmed,waitlist,waitlist');
select pg_temp.as_('fa');
select pg_temp.errs('M9 student cannot remove a signup', $q$select public.remove_signup({sg1}, 'x')$q$, 'not_a_teacher');
select pg_temp.as_('t1');
select pg_temp.errs('M9 remove_signup needs a reason', $q$select public.remove_signup({sg1}, '  ')$q$, 'reason_required');
select pg_temp.errs('M9 promote_signup refuses a confirmed signup', $q$select public.promote_signup({sg1})$q$, 'not_waitlisted');
select pg_temp.eq('M9 teacher removes the first student', $q$select (public.remove_signup({sg1}, 'double booked')).state$q$, 'removed');
select pg_temp.errs('M9 removing twice', $q$select public.remove_signup({sg1}, 'again')$q$, 'signup_not_found');
select pg_temp.back();
select pg_temp.eq('M9 the next waitlisted student is promoted in order', $q$select slot from public.signups where id = {sg2}$q$, 'confirmed');
select pg_temp.eq('M9 the one behind stays on the waitlist', $q$select slot from public.signups where id = {sg3}$q$, 'waitlist');
select pg_temp.t('M9 removal keeps who, when and why', $q$select removed_reason = 'double booked' and removed_by = {t1} and removed_at is not null from public.signups where id = {sg1}$q$);
select pg_temp.eq('M9 shift counts follow', $q$select confirmed_count::text || '/' || waitlist_count::text from public.shifts where id = {fut}$q$, '1/1');
select pg_temp.t('M9 promoted fb (opted in) is texted', $q$select count(*) = 1 from public.outbound_messages where person_id = {fb} and kind = 'promoted'$q$);
select pg_temp.as_('t1');
select pg_temp.errs('M9 manual promotion into a full shift', $q$select public.promote_signup({sg3})$q$, 'shift_full');
select pg_temp.as_('s1');
select pg_temp.errs('M9 student cannot promote', $q$select public.promote_signup({sg3})$q$, 'not_a_teacher');

-- inside the promotion cutoff the waitlist is held until a teacher promotes by hand
select pg_temp.as_('t1');
select pg_temp.eq('M9 teacher removes the confirmed student on the near shift', $q$select (public.remove_signup({g_near_na}, 'cannot make it')).state$q$, 'removed');
select pg_temp.back();
select pg_temp.eq('M9 no automatic promotion inside the cutoff', $q$select slot from public.signups where id = {g_near_nb}$q$, 'waitlist');
select pg_temp.as_('t1');
select pg_temp.eq('M9 manual promotion works inside the cutoff', $q$select (public.promote_signup({g_near_nb})).slot$q$, 'confirmed');

-- a moved shift flags the students it now collides with; the teacher accepts with a reason
select pg_temp.back();
select pg_temp.eq('M9 no clash before the move', $q$select count(*)::text from public.signup_clashes where person_id = {ca}$q$, '0');
select pg_temp.errs('M9 move fut2 onto fut3',
  $q$update public.shifts set starts_at = (select starts_at from public.shifts where id = {fut3}) + interval '30 minutes',
            ends_at = (select ends_at from public.shifts where id = {fut3}) + interval '30 minutes' where id = {fut2}$q$, null);
select pg_temp.eq('M9 clash view shows the pair', $q$select count(*)::text from public.signup_clashes where person_id = {ca}$q$, '1');
select pg_temp.t('M9 both signups are flagged', $q$select count(*) = 2 and bool_and(clash_flagged_at is not null) from public.signups where person_id = {ca} and state = 'active'$q$);
select pg_temp.as_('t1');
select pg_temp.eq('M9 teacher sees the clash', $q$select count(*)::text from public.signup_clashes where person_id = {ca}$q$, '1');
select pg_temp.errs('M9 resolve_clash needs a reason', $q$select public.resolve_clash({g_fut2_ca}, ' ')$q$, 'reason_required');
select pg_temp.as_('ca');
select pg_temp.errs('M9 student cannot resolve a clash', $q$select public.resolve_clash({g_fut2_ca}, 'ok')$q$, 'not_a_teacher');
select pg_temp.as_('o1');
select pg_temp.eq('M9 other school student sees no clashes', $q$select count(*)::text from public.signup_clashes$q$, '0');
select pg_temp.as_('t1');
select pg_temp.t('M9 resolve_clash records the teacher and reason', $q$select overlap_override_by = {t1} and overlap_override_reason = 'ok, same room' from public.resolve_clash({g_fut2_ca}, 'ok, same room')$q$);
select pg_temp.errs('M9 resolving a resolved clash', $q$select public.resolve_clash({g_fut2_ca}, 'again')$q$, 'not_clashing');
select pg_temp.eq('M9 clash view is empty after the override', $q$select count(*)::text from public.signup_clashes where person_id = {ca}$q$, '0');
select pg_temp.back();
select pg_temp.eq('M9 flags cleared', $q$select count(*)::text from public.signups where person_id = {ca} and state = 'active' and clash_flagged_at is not null$q$, '0');

-- ===================================================================== M8 canvas curve and batches

select pg_temp.back();
select pg_temp.eq('M8 25 of 25 hours is full points', $q$select public.curve_points(25, 25)::text$q$, '20');
select pg_temp.eq('M8 12.5 of 25 hours is 10', $q$select public.curve_points(12.5, 25)::text$q$, '10');
select pg_temp.eq('M8 3 of 25 hours is 2', $q$select public.curve_points(3, 25)::text$q$, '2');
select pg_temp.eq('M8 30 of 25 hours is capped at 20', $q$select public.curve_points(30, 25)::text$q$, '20');
select pg_temp.eq('M8 zero hours is zero', $q$select public.curve_points(0, 25)::text$q$, '0');
select pg_temp.eq('M8 negative hours floor at zero', $q$select public.curve_points(-4, 25)::text$q$, '0');
select pg_temp.eq('M8 24.9 of 25 hours never shows full points', $q$select public.curve_points(24.9, 25)::text$q$, '19');
select pg_temp.eq('M8 10 of 16 hours is 13', $q$select public.curve_points(10, 16)::text$q$, '13');

select pg_temp.as_('s1');
select pg_temp.errs('M8 student cannot plan an assignment', $q$select public.plan_canvas_assignment({term_spring}, 9990001, 'x')$q$, 'not_a_teacher');
select pg_temp.as_('t1');
select pg_temp.errs('M8 term of another school', $q$select public.plan_canvas_assignment({term_other}, 9990001, 'x')$q$, 'term_not_found');
select pg_temp.runj('CV', $q$select to_jsonb(public.plan_canvas_assignment({term_spring}, 9990001, 'Pilot Service Hours'))::text$q$);
select pg_temp.eq('M8 plan is planned with the school goal and 20 points', $q$select (pg_temp.getj('CV') ->> 'status') || '/' || (pg_temp.getj('CV') ->> 'hours_goal') || '/' || (pg_temp.getj('CV') ->> 'points_possible')$q$, 'planned/25.00/20.00');
select pg_temp.errs('M8 one assignment per term', $q$select public.plan_canvas_assignment({term_spring}, 9990001, 'again')$q$, 'assignment_exists');
select pg_temp.back();
select pg_temp.putq('cva', $q$select id from public.canvas_assignments where school_id = {T}$q$);
select pg_temp.eq('M8 Fall hours do not carry over (no push for a Fall-only student)', $q$select count(*)::text from public.canvas_pushes where person_id = {s9}$q$, '0');
select pg_temp.eq('M8 a disabled student has no push', $q$select count(*)::text from public.canvas_pushes where person_id = {d1} and status in ('queued', 'sending')$q$, '0');
select pg_temp.as_('t1');
select pg_temp.errs('M8 s9 earns 5 Spring hours', $q$select public.adjust_hours({s9}, 5, 'pilot test hours')$q$, null);
select pg_temp.back();
select pg_temp.eq('M8 only current-term hours count (5 not 7)', $q$select hours::text from public.canvas_pushes where person_id = {s9}$q$, '5.00');
select pg_temp.t('M8 ledger change queued the push', $q$select status = 'queued' from public.canvas_pushes where person_id = {s9}$q$);

-- links put students in the curve; three students make the median 25
select pg_temp.errs('M8 mark created', $q$select public.mark_canvas_assignment_created({cva}, 777001)$q$, null);
select pg_temp.errs('M8 link s11', $q$select public.link_canvas_user({s11}, 880011, 'email', now() - interval '10 days')$q$, null);
select pg_temp.errs('M8 link s12', $q$select public.link_canvas_user({s12}, 880012, 'sis_id', now() - interval '10 days')$q$, null);
select pg_temp.errs('M8 link s13', $q$select public.link_canvas_user({s13}, 880013, 'manual', now() - interval '10 days')$q$, null);
select public.canvas_resync();
select pg_temp.t('M8 target is the median of linked students (25 h)', $q$select (public._curve_state({cva})).target = 25 and (public._curve_state({cva})).members = 3$q$);
select pg_temp.eq('M8 25h student scores 20', $q$select score::text || '/' || hours::text from public.canvas_pushes where person_id = {s11}$q$, '20.00/25.00');
select pg_temp.eq('M8 12.5h student scores 10', $q$select score::text from public.canvas_pushes where person_id = {s12}$q$, '10.00');
select pg_temp.eq('M8 30h student is capped at 20', $q$select score::text || '/' || hours::text from public.canvas_pushes where person_id = {s13}$q$, '20.00/30.00');
select pg_temp.t('M8 nothing is claimable without a confirmed batch', $q$select count(*) = 0 from public.claim_canvas_pushes(1000) where canvas_course_id = 9990001$q$);

-- a batch: preview, confirm inside the send window, claim, finish
update public.schools set timezone = 'Etc/GMT' || to_char(((extract(hour from now() at time zone 'UTC')::integer - 12 + 12 + 24) % 24) - 12, 'FMSG99') where id = pg_temp.f('T');
select pg_temp.putq('b1', $q$select gen_random_uuid()$q$);
select pg_temp.as_('s1');
select pg_temp.as_svc();
select pg_temp.errs('M8 student cannot preview', $q$select public.preview_canvas_batch({s1}, {b1}, {cva}, '[]')$q$, 'not_a_teacher');
select pg_temp.as_back();
select pg_temp.as_('t1');
select pg_temp.as_svc();
select pg_temp.runj('PV', $q$select public.preview_canvas_batch({t1}, {b1}, {cva}, '[{"canvas_user_id":880011,"score":null,"excused":false},{"canvas_user_id":880012,"score":null,"excused":false},{"canvas_user_id":880013,"score":null,"excused":false}]')::text$q$);
select pg_temp.as_back();
select pg_temp.eq('M8 preview counts three new scores', $q$select (pg_temp.getj('PV') -> 'counts' ->> 'new')$q$, '3');
select pg_temp.t('M8 preview lists unlinked students with hours', $q$select (pg_temp.getj('PV') -> 'counts' ->> 'unlinked')::integer >= 1$q$);
select pg_temp.eq('M8 preview target is 25', $q$select (pg_temp.getj('PV') ->> 'target')$q$, '25.00');
select pg_temp.back();
select pg_temp.t('M8 nothing is claimable before confirm', $q$select count(*) = 0 from public.claim_canvas_pushes(1000) where canvas_course_id = 9990001$q$);
select pg_temp.as_('t1');
select pg_temp.as_svc();
select pg_temp.errs('M8 confirm refuses a changed Canvas value', $q$select public.confirm_canvas_batch({t1}, {b1}, '[{"canvas_user_id":880011,"score":7,"excused":false},{"canvas_user_id":880012,"score":null},{"canvas_user_id":880013,"score":null}]')$q$, 'canvas_changed');
select pg_temp.as_back();
select pg_temp.as_svc();
select pg_temp.errs('M8 confirm', $q$select public.confirm_canvas_batch({t1}, {b1}, '[{"canvas_user_id":880011,"score":null},{"canvas_user_id":880012,"score":null},{"canvas_user_id":880013,"score":null}]')$q$, null);
select pg_temp.as_back();
select pg_temp.back();
select pg_temp.t('M8 claim_canvas_pushes hands out nothing while Canvas sync is off', $q$select count(*) = 0 from public.claim_canvas_pushes(1000) where canvas_course_id = 9990001$q$);
update public.schools set settings = settings || '{"feature.canvas_sync": true}' where id = pg_temp.f('T');
select pg_temp.t('M8 claim hands out the chosen students with absolute scores',
  $q$select count(*) = 3 and bool_and(canvas_assignment_id = 777001)
        and sum(score) = 50 and bool_or(canvas_user_id = 880012 and score = 10.00)
      from public.claim_canvas_pushes(1000) where canvas_course_id = 9990001$q$);
select pg_temp.t('M8 claim is not repeated', $q$select count(*) = 0 from public.claim_canvas_pushes(1000) where canvas_course_id = 9990001$q$);
select pg_temp.as_('t1');
select pg_temp.errs('M8 s12 earns 5 more hours', $q$select public.adjust_hours({s12}, 5, 'pilot test hours')$q$, null);
select pg_temp.errs('M8 s11 earns 10 more hours', $q$select public.adjust_hours({s11}, 10, 'pilot test hours')$q$, null);
select pg_temp.back();
select pg_temp.eq('M8 a push that is mid-send is updated in place', $q$select status || '/' || hours::text || '/' || send_score::text from public.canvas_pushes where person_id = {s11}$q$, 'sending/35.00/20.00');
select pg_temp.errs('M8 finish batch', $q$select public.finish_canvas_batch({b1}, (select jsonb_agg(jsonb_build_object('push_id', id, 'score', send_score, 'excused', send_excused)) from public.canvas_pushes where batch_id = {b1}))$q$, null);
select pg_temp.eq('M8 batch is done', $q$select status from public.canvas_push_batches where id = {b1}$q$, 'done');
select pg_temp.eq('M8 unchanged score stays sent', $q$select status || '/' || last_sent_score::text from public.canvas_pushes where person_id = {s11}$q$, 'sent/20.00');
select pg_temp.eq('M8 new hours move the target (30) and requeue the new absolute score', $q$select status || '/' || hours::text || '/' || score::text from public.canvas_pushes where person_id = {s12}$q$, 'queued/17.50/12.00');

-- a batch with a failed write
select pg_temp.putq('b2', $q$select gen_random_uuid()$q$);
select pg_temp.as_('t1');
select pg_temp.as_svc();
select pg_temp.runj('PV2', $q$select public.preview_canvas_batch({t1}, {b2}, {cva}, '[{"canvas_user_id":880011,"score":20},{"canvas_user_id":880012,"score":10},{"canvas_user_id":880013,"score":20}]')::text$q$);
select pg_temp.as_back();
select pg_temp.eq('M8 second preview has one raise', $q$select (pg_temp.getj('PV2') -> 'counts' ->> 'up') || '/' || (pg_temp.getj('PV2') -> 'counts' ->> 'unchanged')$q$, '1/2');
select pg_temp.as_svc();
select pg_temp.errs('M8 confirm second batch', $q$select public.confirm_canvas_batch({t1}, {b2}, '[{"canvas_user_id":880011,"score":20},{"canvas_user_id":880012,"score":10},{"canvas_user_id":880013,"score":20}]')$q$, null);
select pg_temp.as_back();
select pg_temp.back();
select pg_temp.t('M8 claim hands out the raise', $q$select count(*) = 1 and bool_and(score = 12.00 and canvas_user_id = 880012) from public.claim_canvas_pushes(1000) where canvas_course_id = 9990001$q$);
select pg_temp.errs('M8 finish second batch as failed', $q$select public.finish_canvas_batch({b2}, (select jsonb_agg(jsonb_build_object('push_id', id, 'error', 'canvas 500')) from public.canvas_pushes where batch_id = {b2}))$q$, null);
select pg_temp.eq('M8 failed push carries its error', $q$select status || '/' || error from public.canvas_pushes where person_id = {s12}$q$, 'failed/canvas 500');
select pg_temp.eq('M8 failed batch is failed', $q$select status from public.canvas_push_batches where id = {b2}$q$, 'failed');
select public.canvas_resync();
select pg_temp.eq('M8 the hourly resync requeues the failed push', $q$select status from public.canvas_pushes where person_id = {s12}$q$, 'queued');
select pg_temp.t('M8 a requeued push of a failed batch is not claimable', $q$select count(*) = 0 from public.claim_canvas_pushes(1000) where canvas_course_id = 9990001$q$);

select pg_temp.as_('t1');
select pg_temp.eq('M8 teacher reads the school assignments', $q$select count(*)::text from public.canvas_assignments$q$, '1');
select pg_temp.eq('M8 teacher reads the school links', $q$select count(*)::text from public.canvas_links where school_id = {T}$q$, '3');
select pg_temp.t('M8 teacher reads pushes', $q$select count(*) >= 4 from public.canvas_pushes$q$);
select pg_temp.eq('M8 teacher reads batches', $q$select count(*)::text from public.canvas_push_batches$q$, '2');
select pg_temp.as_('s11');
select pg_temp.eq('M8 student reads no assignments', $q$select count(*)::text from public.canvas_assignments$q$, '0');
select pg_temp.eq('M8 student reads no links', $q$select count(*)::text from public.canvas_links$q$, '0');
select pg_temp.eq('M8 student reads no pushes', $q$select count(*)::text from public.canvas_pushes$q$, '0');
select pg_temp.eq('M8 student reads no batches', $q$select count(*)::text from public.canvas_push_batches$q$, '0');
select pg_temp.errl('M8 student cannot call claim_canvas_pushes', $q$select * from public.claim_canvas_pushes()$q$, 'permission denied%');
select pg_temp.as_('to1');
select pg_temp.eq('M8 other school teacher sees nothing of T', $q$select count(*)::text from public.canvas_assignments where school_id = {T}$q$, '0');
select pg_temp.eq('M8 other school teacher sees no batches', $q$select count(*)::text from public.canvas_push_batches$q$, '0');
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
  if v_fail > 0 then raise exception 'pilot_rules: % assertion(s) failed', v_fail; end if;
end $$;
rollback;
