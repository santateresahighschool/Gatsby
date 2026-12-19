-- Staff import and past hours (migration 20270121120000). Self-asserting, builds its own schools, always rolls back:
--   psql "$DB_URL" -f supabase/tests/roster_staff_hours.sql
-- Addresses end in @pilot-test.invalid. Any failed assertion makes the script end with an error after the summary.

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

-- ===================================================================== fixtures

do $$
declare v_t uuid;
begin
  insert into public.schools (slug, name, timezone, student_domains, staff_domains)
  values ('rsh-' || substr(md5(random()::text), 1, 10), 'Roster Staff Test', 'America/Los_Angeles', '{school-test.invalid}', '{staff-test.invalid}')
  returning id into v_t;
  perform pg_temp.put('T', v_t);
  insert into public.terms (school_id, name, starts_on, ends_on) values (v_t, 'Now', current_date - 60, current_date + 60);
  perform pg_temp.mkp('adm', v_t, 'staff');
  update public.people set is_admin = true where id = pg_temp.f('adm');
  perform pg_temp.mkp('stf', v_t, 'staff');
  perform pg_temp.mkp('s1', v_t, 'student');
end $$;

-- ===================================================================== staff rows

select pg_temp.as_('adm');
select pg_temp.put('b1', gen_random_uuid());
select pg_temp.eq('staff: a role staff row lands as active staff with no grade',
  $q$select (r ->> 'applied') from public.roster_import({b1}, '[{"name":"Mr Pham","email":"pham@staff-test.invalid","role":"staff"},{"name":"Kid One","email":"kid1@school-test.invalid","grade":"10"}]') r$q$, '2');
select pg_temp.eq('staff: role, status, grade and admin flag',
  $q$select role || '/' || status || '/' || coalesce(grade::text, 'none') || '/' || is_admin from public.people where school_id = {T} and email = 'pham@staff-test.invalid'$q$, 'staff/active/none/false');
select pg_temp.eq('staff: a row without a role is still a student',
  $q$select role || '/' || grade from public.people where school_id = {T} and email = 'kid1@school-test.invalid'$q$, 'student/10');
select pg_temp.eq('staff: a staff row with a grade given still lands',
  $q$select (public.roster_import(gen_random_uuid(), '[{"name":"Ms Lee","email":"lee@staff-test.invalid","role":"staff","grade":"11"}]') ->> 'applied')$q$, '1');
select pg_temp.eq('staff: and with no grade',
  $q$select coalesce(grade::text, 'none') from public.people where school_id = {T} and email = 'lee@staff-test.invalid'$q$, 'none');
select pg_temp.eq('staff: undo removes the untouched staff row and the student',
  $q$select (r ->> 'removed') || '/' || (r ->> 'kept') from public.roster_import_undo({b1}) r$q$, '2/0');
select pg_temp.back();

-- ===================================================================== past hours

select pg_temp.as_('stf');
select pg_temp.errs('hours: staff without admin cannot import hours', $q$select public.roster_import_hours(gen_random_uuid(), '[{"email":"s1@pilot-test.invalid","hours":2}]', 'File')$q$, 'not_an_admin');
select pg_temp.back();
select pg_temp.as_('adm');
select pg_temp.errs('hours: a reason is required', $q$select public.roster_import_hours(gen_random_uuid(), '[{"email":"s1@pilot-test.invalid","hours":2}]', '  ')$q$, 'reason_required');
select pg_temp.errs('hours: an empty list', $q$select public.roster_import_hours(gen_random_uuid(), '[]', 'File')$q$, 'no_rows');
select pg_temp.put('h1', gen_random_uuid());
select pg_temp.eq('hours: counts applied and skipped with a reason each',
  $q$select (r ->> 'applied') || '/' || (select string_agg((x ->> 'row') || ':' || (x ->> 'reason'), ',' order by (x ->> 'row')::int) from jsonb_array_elements(r -> 'skipped') x)
       from public.roster_import_hours({h1}, '[
         {"email":"S1@pilot-test.invalid","hours":"3.5","on":"2026-10-04"},
         {"email":"nobody@school-test.invalid","hours":2},
         {"email":"s1@pilot-test.invalid","hours":0},
         {"email":"stf@pilot-test.invalid","hours":"abc"},
         {"email":"stf@pilot-test.invalid","hours":4}
       ]', 'Imported: SignUp.com report') r$q$, '2/2:not_found,3:bad_hours,4:bad_hours');
select pg_temp.eq('hours: entries are manual with the file as the reason',
  $q$select count(*) || '/' || sum(hours) || '/' || min(reason) from public.hours_entries where school_id = {T} and reason = 'Imported: SignUp.com report' and voided_at is null$q$, '2/7.50/Imported: SignUp.com report');
select pg_temp.eq('hours: a past date lands on that day at school noon',
  $q$select to_char(effective_at at time zone 'America/Los_Angeles', 'YYYY-MM-DD HH24:MI') from public.hours_entries where person_id = {s1} and reason = 'Imported: SignUp.com report'$q$, '2026-10-04 12:00');
select pg_temp.eq('hours: running the same file again credits nothing',
  $q$select (r ->> 'applied') || '/' || (r -> 'skipped' -> 0 ->> 'reason') from public.roster_import_hours(gen_random_uuid(), '[{"email":"s1@pilot-test.invalid","hours":3.5}]', 'Imported: SignUp.com report') r$q$, '0/already_imported');
select pg_temp.eq('hours: a retry with the same batch id returns the stored result',
  $q$select (public.roster_import_hours({h1}, '[{"email":"s1@pilot-test.invalid","hours":9}]', 'Imported: SignUp.com report') ->> 'applied')$q$, '2');
select pg_temp.eq('hours: undo_batch voids the entries',
  $q$select (r ->> 'reverted') from public.undo_batch({h1}, 'import undone') r$q$, '2');
select pg_temp.eq('hours: voided entries no longer block a fresh import',
  $q$select (r ->> 'applied') from public.roster_import_hours(gen_random_uuid(), '[{"email":"s1@pilot-test.invalid","hours":3.5}]', 'Imported: SignUp.com report') r$q$, '1');
select pg_temp.back();

\o
\set QUIET off
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from res;
select n, name from res where not ok order by n;
do $$
declare v_fail integer;
begin
  select count(*) into v_fail from res where not ok;
  if v_fail > 0 then raise exception 'roster_staff_hours: % assertion(s) failed', v_fail; end if;
end $$;
rollback;
