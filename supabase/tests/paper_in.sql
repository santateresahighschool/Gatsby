-- Paper In backend test (migrations 20261231100000, 20261231110000, 20261231120000). Self-asserting, builds its own school, always rolls back:
--   psql "$DB_URL" -f supabase/tests/paper_in.sql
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
declare v_t uuid; v_e uuid; v_s uuid;
begin
  insert into public.schools (slug, name, timezone)
  values ('paper-test-' || substr(md5(random()::text), 1, 10), 'Paper Test School', 'America/Los_Angeles')
  returning id into v_t;
  perform pg_temp.put('T', v_t);
  insert into public.terms (school_id, name, starts_on, ends_on) values (v_t, 'Now', current_date - 60, current_date + 60);
  perform pg_temp.mkp('adm', v_t, 'staff');
  update public.people set is_admin = true where id = pg_temp.f('adm');
  perform pg_temp.mkp('stf', v_t, 'staff');
  perform pg_temp.mkp('s1', v_t, 'student');
  perform pg_temp.mkp('s2', v_t, 'student');
  insert into public.events (school_id, title, location) values (v_t, 'Blood Drive', 'Gym') returning id into v_e;
  insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity)
  values (v_e, v_t, now() - interval '1 day', now() - interval '1 day' + interval '3 hours', 20) returning id into v_s;
  perform pg_temp.put('sh', v_s);
end $$;

-- ===================================================================== month boundary

select pg_temp.eq('month: 11:30pm Dec 31 in LA is still December',
  $q$select public._paper_month({T}, '2027-01-01 07:30+00')::text$q$, '2026-12-01');
select pg_temp.eq('month: 12:30am Jan 1 in LA is January',
  $q$select public._paper_month({T}, '2027-01-01 08:30+00')::text$q$, '2027-01-01');

-- ===================================================================== who may scan

select pg_temp.as_('stf');
select pg_temp.errs('access: staff without admin cannot read the quota', $q$select public.paper_quota()$q$, 'not_an_admin');
select pg_temp.errs('access: staff without admin cannot spend a scan', $q$select public.paper_scan_start({sh})$q$, 'not_an_admin');
select pg_temp.back();
select pg_temp.as_('s1');
select pg_temp.errs('access: a student cannot spend a scan', $q$select public.paper_scan_start({sh})$q$, 'not_an_admin');
select pg_temp.eq('access: a student sees no scan rows', $q$select count(*)::text from public.paper_scans$q$, '0');
select pg_temp.back();

-- ===================================================================== quota

select pg_temp.as_('adm');
select pg_temp.eq('quota: a fresh school has 30', $q$select public.paper_quota()::text$q$, '30');
select pg_temp.put('scan1', (public.paper_scan_start(pg_temp.f('sh')) ->> 'scan_id')::uuid);
select pg_temp.eq('quota: a scan spends one', $q$select public.paper_quota()::text$q$, '29');
select pg_temp.put('scanx', (public.paper_scan_start(pg_temp.f('sh')) ->> 'scan_id')::uuid);
select pg_temp.eq('quota: a failed read gives the scan back', $q$select public.paper_scan_finish({scanx}, false)::text$q$, '29');
select pg_temp.eq('quota: a successful read keeps it spent', $q$select public.paper_scan_finish({scan1}, true, 'test-model')::text$q$, '29');
select pg_temp.eq('quota: a read scan cannot be given back', $q$select public.paper_scan_finish({scan1}, false)::text$q$, '29');
select pg_temp.back();

-- A read that never finished (tab closed, server died) stops counting once it is stale.
insert into public.paper_scans (school_id, scanned_by, month, scanned_at)
values (pg_temp.f('T'), pg_temp.f('adm'), public._paper_month(pg_temp.f('T'), now()), now() - interval '10 minutes');
select pg_temp.as_('adm');
select pg_temp.eq('quota: a scan stuck reading does not use up the quota', $q$select public.paper_quota()::text$q$, '29');
select pg_temp.back();

-- Fill the month: 29 more this month, plus 30 last month that must not count.
insert into public.paper_scans (school_id, scanned_by, month, status)
select pg_temp.f('T'), pg_temp.f('adm'), public._paper_month(pg_temp.f('T'), now()), 'read' from generate_series(1, 29);
insert into public.paper_scans (school_id, scanned_by, month, status)
select pg_temp.f('T'), pg_temp.f('adm'), (public._paper_month(pg_temp.f('T'), now()) - interval '1 month')::date, 'read' from generate_series(1, 30);

select pg_temp.as_('adm');
select pg_temp.eq('quota: last month does not count, this month is used up', $q$select public.paper_quota()::text$q$, '0');
select pg_temp.errs('quota: the 31st scan this month is refused', $q$select public.paper_scan_start({sh})$q$, 'paper_quota_used');
select pg_temp.back();

-- ===================================================================== confirm and undo

select pg_temp.put('b1', gen_random_uuid());
select pg_temp.as_('adm');
select pg_temp.eq('confirm: two good rows and one bad are credited and skipped',
  $q$select (r ->> 'applied') || '/' || jsonb_array_length(r -> 'skipped') from public.paper_confirm({b1}, {scan1},
    jsonb_build_array(jsonb_build_object('person_id', {s1}, 'hours', 2.5), jsonb_build_object('person_id', {s2}, 'hours', 3),
                      jsonb_build_object('person_id', {stf}, 'hours', 1))) r$q$, '2/1');
select pg_temp.eq('confirm: the same request id again changes nothing',
  $q$select (r ->> 'applied') from public.paper_confirm({b1}, {scan1}, '[{"person_id":"00000000-0000-0000-0000-000000000000","hours":1}]') r$q$, '2');
select pg_temp.errs('confirm: a second confirm of the same sheet is refused',
  $q$select public.paper_confirm(gen_random_uuid(), {scan1}, jsonb_build_array(jsonb_build_object('person_id', {s1}, 'hours', 1)))$q$, 'already_confirmed');
select pg_temp.back();
select pg_temp.eq('confirm: ledger rows are manual, approved by the admin, dated to the shift',
  $q$select count(*)::text from public.hours_entries h join public.shifts s on s.id = {sh}
      where h.school_id = {T} and h.kind = 'manual' and h.created_by = {adm} and h.effective_at = s.starts_at
        and h.reason = 'Paper sheet: Blood Drive' and h.voided_at is null$q$, '2');
select pg_temp.eq('confirm: hours total 5.5', $q$select sum(hours)::text from public.hours_entries where school_id = {T} and voided_at is null$q$, '5.50');

select pg_temp.as_('adm');
select pg_temp.val($q$select public.undo_batch({b1}, 'undo')::text$q$);
select pg_temp.back();
select pg_temp.eq('undo: every sheet row is voided', $q$select count(*)::text from public.hours_entries where school_id = {T} and voided_at is null$q$, '0');

select pg_temp.as_('adm');
select pg_temp.eq('undo: after undo the sheet can be confirmed again',
  $q$select (r ->> 'applied') from public.paper_confirm(gen_random_uuid(), {scan1}, jsonb_build_array(jsonb_build_object('person_id', {s1}, 'hours', 2))) r$q$, '1');
select pg_temp.errs('confirm: an empty sheet is refused', $q$select public.paper_confirm(gen_random_uuid(), {scan1}, '[]'::jsonb)$q$, 'no_rows');
select pg_temp.back();
select pg_temp.put('scan2', (select id from public.paper_scans where school_id = pg_temp.f('T') and status = 'read' and shift_id is null limit 1));
update public.paper_scans set shift_id = pg_temp.f('sh') where id = pg_temp.f('scan2');
select pg_temp.as_('adm');
select pg_temp.eq('confirm: zero hours, too many hours and a repeated student are skipped',
  $q$select (r ->> 'applied') || '/' || jsonb_array_length(r -> 'skipped') from public.paper_confirm(gen_random_uuid(), {scan2},
    jsonb_build_array(jsonb_build_object('person_id', {s2}, 'hours', 2), jsonb_build_object('person_id', {s2}, 'hours', 2),
                      jsonb_build_object('person_id', {s1}, 'hours', 0), jsonb_build_object('person_id', {s1}, 'hours', 30))) r$q$, '1/3');
select pg_temp.back();
select pg_temp.put('scan3', (select id from public.paper_scans where school_id = pg_temp.f('T') and status = 'read' and shift_id is null limit 1));
update public.paper_scans set shift_id = pg_temp.f('sh') where id = pg_temp.f('scan3');
select pg_temp.as_('adm');
select pg_temp.eq('confirm: a second photo of the same shift does not pay anyone twice',
  $q$select (r ->> 'applied') || '/' || (r -> 'skipped' -> 0 ->> 'reason') from public.paper_confirm(gen_random_uuid(), {scan3},
    jsonb_build_array(jsonb_build_object('person_id', {s1}, 'hours', 2))) r$q$, '0/already_credited');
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
  if v_fail > 0 then raise exception 'paper_in: % assertion(s) failed', v_fail; end if;
end $$;
rollback;
