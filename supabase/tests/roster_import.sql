-- Roster import test (migration 20270102130000). Self-asserting, builds its own schools, always rolls back:
--   psql "$DB_URL" -f supabase/tests/roster_import.sql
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
declare v_t uuid; v_o uuid; v_e uuid; v_s uuid;
begin
  insert into public.schools (slug, name, timezone, student_domains)
  values ('roster-' || substr(md5(random()::text), 1, 10), 'Roster Test School', 'America/Los_Angeles', '{school-test.invalid}')
  returning id into v_t;
  perform pg_temp.put('T', v_t);
  insert into public.terms (school_id, name, starts_on, ends_on) values (v_t, 'Now', current_date - 60, current_date + 60);
  insert into public.schools (slug, name, timezone, student_domains)
  values ('roster-o-' || substr(md5(random()::text), 1, 10), 'Other School', 'America/Los_Angeles', '{other-test.invalid}')
  returning id into v_o;
  perform pg_temp.put('O', v_o);
  perform pg_temp.mkp('adm', v_t, 'staff');
  update public.people set is_admin = true where id = pg_temp.f('adm');
  perform pg_temp.mkp('stf', v_t, 'staff');
  perform pg_temp.mkp('s1', v_t, 'student');
  perform pg_temp.mkp('oadm', v_o, 'staff');
  update public.people set is_admin = true where id = pg_temp.f('oadm');
  -- already on the roster of school T (a student with a login) and of school O only
  insert into public.people (school_id, email, full_name, role, status, grade)
  values (v_o, 'shared@school-test.invalid', 'Shared Elsewhere', 'student', 'active', 10);
end $$;

create function pg_temp.rows_(p_n integer) returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object('name', 'Kid ' || g, 'email', 'kid' || g || '@school-test.invalid', 'grade', 9 + g % 4))
    from generate_series(1, p_n) g
$$;

-- ===================================================================== who may import

select pg_temp.as_('stf');
select pg_temp.errs('access: staff without admin cannot import', $q$select public.roster_import(gen_random_uuid(), '[{"name":"A B","email":"ab@school-test.invalid","grade":9}]')$q$, 'not_an_admin');
select pg_temp.errs('access: staff without admin cannot preview', $q$select public.roster_import_preview('[{"name":"A B","email":"ab@school-test.invalid","grade":9}]')$q$, 'not_an_admin');
select pg_temp.errs('access: staff without admin cannot undo', $q$select public.roster_import_undo(gen_random_uuid())$q$, 'not_an_admin');
select pg_temp.back();
select pg_temp.as_('s1');
select pg_temp.errs('access: a student cannot import', $q$select public.roster_import(gen_random_uuid(), '[{"name":"A B","email":"ab@school-test.invalid","grade":9}]')$q$, 'not_an_admin');
select pg_temp.back();

-- ===================================================================== codes

select pg_temp.as_('adm');
select pg_temp.errs('codes: an empty list', $q$select public.roster_import(gen_random_uuid(), '[]')$q$, 'no_rows');
select pg_temp.errs('codes: not a list', $q$select public.roster_import(gen_random_uuid(), '{"a":1}')$q$, 'no_rows');
select pg_temp.errs('codes: null rows', $q$select public.roster_import(gen_random_uuid(), null)$q$, 'no_rows');
select pg_temp.errs('codes: 3001 rows', $q$select public.roster_import(gen_random_uuid(), pg_temp.rows_(3001))$q$, 'too_many_rows');
select pg_temp.errs('codes: preview 3001 rows', $q$select public.roster_import_preview(pg_temp.rows_(3001))$q$, 'too_many_rows');
select pg_temp.eq('codes: nothing was written by the refused calls', $q$select count(*)::text from public.people where email like 'kid%@school-test.invalid'$q$, '0');
select pg_temp.eq('codes: exactly 3000 rows is allowed', $q$select (public.roster_import(gen_random_uuid(), pg_temp.rows_(3000)) ->> 'applied')$q$, '3000');
select pg_temp.back();
delete from public.people where email like 'kid%@school-test.invalid';
delete from public.batches where school_id = pg_temp.f('T');

-- ===================================================================== preview and happy path

select pg_temp.as_('adm');
select pg_temp.put('mixed', gen_random_uuid());
create temp table mixed (j jsonb);
grant all on mixed to public;
insert into mixed values ($j$[
  {"name":"  Ana   Ruiz ","email":" ANA.Ruiz@School-Test.invalid ","grade":"9"},
  {"name":"Ben Cho","email":"ben@school-test.invalid","grade":12},
  {"name":"Cy Dee","email":"cy@gmail-ish.invalid","grade":10},
  {"name":"","email":"noname@school-test.invalid","grade":10},
  {"name":"Bad Mail","email":"not-an-email","grade":10},
  {"name":"Too Young","email":"young@school-test.invalid","grade":8},
  {"name":"No Grade","email":"nograde@school-test.invalid"},
  {"name":"Blank Grade","email":"blankgrade@school-test.invalid","grade":"  "},
  {"name":"Odd Grade","email":"oddgrade@school-test.invalid","grade":"2027"},
  {"name":"Ana Again","email":"ana.ruiz@school-test.invalid","grade":9},
  {"name":"Existing Kid","email":"s1@pilot-test.invalid","grade":11},
  {"name":"Staffer","email":"stf@pilot-test.invalid","grade":11},
  {"name":"Shared Here","email":"shared@school-test.invalid","grade":10}
]$j$);
select pg_temp.eq('preview: counts new, exists and off-domain',
  $q$select (r ->> 'new') || '/' || (r ->> 'exists') || '/' || (r ->> 'off_domain') from public.roster_import_preview((select j from mixed)) r$q$, '6/2/1');
select pg_temp.eq('preview: one-word reasons per rejected row',
  $q$select string_agg((x ->> 'row') || ':' || (x ->> 'reason'), ',' order by (x ->> 'row')::int)
       from public.roster_import_preview((select j from mixed)) r, jsonb_array_elements(r -> 'rejected') x$q$,
  '4:name,5:email,6:grade,9:grade,10:duplicate');
select pg_temp.eq('preview: writes nothing', $q$select count(*)::text from public.people where email = 'ben@school-test.invalid'$q$, '0');

select pg_temp.put('b1', gen_random_uuid());
select pg_temp.eq('import: result counts',
  $q$select (r ->> 'applied') || '/' || (r ->> 'existing') || '/' || (r ->> 'off_domain') || '/' || jsonb_array_length(r -> 'skipped')
       from public.roster_import({b1}, (select j from mixed)) r$q$, '6/2/1/5');
select pg_temp.eq('import: lowercased, trimmed, collapsed, student, active, grade',
  $q$select role || '/' || status || '/' || full_name || '/' || grade from public.people where email = 'ana.ruiz@school-test.invalid'$q$, 'student/active/Ana Ruiz/9');
select pg_temp.eq('import: rows land in the callers school', $q$select count(*)::text from public.people where school_id = {T} and email in ('ana.ruiz@school-test.invalid','ben@school-test.invalid','cy@gmail-ish.invalid','shared@school-test.invalid')$q$, '4');
select pg_temp.eq('import: a rejected row is not written', $q$select count(*)::text from public.people where email in ('noname@school-test.invalid','young@school-test.invalid','oddgrade@school-test.invalid')$q$, '0');
select pg_temp.eq('grade optional: a missing or blank grade lands as a student with no grade',
  $q$select count(*) || '/' || count(*) filter (where grade is null and role = 'student' and status = 'active') from public.people where school_id = {T} and email in ('nograde@school-test.invalid','blankgrade@school-test.invalid')$q$, '2/2');
select pg_temp.eq('grade optional: a given grade that is not 9 to 12 is still refused', $q$select jsonb_array_length(r -> 'rejected')::text || '/' || (r ->> 'new') from public.roster_import_preview('[{"name":"X Y","email":"xy@school-test.invalid","grade":"8"}]') r$q$, '1/0');
select pg_temp.eq('import: an existing address keeps its name', $q$select full_name from public.people where school_id = {T} and email = 's1@pilot-test.invalid'$q$, 'Roles S1');
select pg_temp.eq('import: a retry with the same batch id returns the stored result and adds nothing',
  $q$select (public.roster_import({b1}, (select j from mixed)) ->> 'applied') || '/' || (select count(*) from public.people where school_id = {T})$q$, '6/' || (select count(*) from public.people where school_id = pg_temp.f('T'))::text);
select pg_temp.eq('import: a second import of the same list adds none',
  $q$select (public.roster_import(gen_random_uuid(), (select j from mixed)) ->> 'applied')$q$, '0');
select pg_temp.back();

-- ===================================================================== cross-school isolation

select pg_temp.as_('oadm');
select pg_temp.eq('isolation: the same address is new in another school',
  $q$select (r ->> 'new') from public.roster_import_preview('[{"name":"Ana Ruiz","email":"ana.ruiz@school-test.invalid","grade":9}]') r$q$, '1');
select pg_temp.errs('isolation: another school cannot undo this batch', $q$select public.roster_import_undo({b1})$q$, 'batch_not_found');
select pg_temp.eq('isolation: school O gained nothing', $q$select count(*)::text from public.people where school_id = {O} and email = 'ben@school-test.invalid'$q$, '0');
select pg_temp.back();

-- ===================================================================== undo safety

select pg_temp.as_('adm');
select pg_temp.errs('undo: an unknown batch', $q$select public.roster_import_undo(gen_random_uuid())$q$, 'batch_not_found');
select pg_temp.back();

-- Ana gets a login, Ben gets a signup, Cy gets an hours entry; Shared stays untouched.
do $$
declare v_auth uuid := gen_random_uuid(); v_e uuid; v_s uuid; v_g uuid;
begin
  insert into auth.users (id, aud, role, email) values (v_auth, 'authenticated', 'authenticated', 'ana.ruiz@school-test.invalid');
  update public.people set auth_user_id = v_auth where school_id = pg_temp.f('T') and email = 'ana.ruiz@school-test.invalid';
  insert into public.events (school_id, title, location) values (pg_temp.f('T'), 'Drive', 'Gym') returning id into v_e;
  insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity)
  values (v_e, pg_temp.f('T'), now() + interval '2 days', now() + interval '2 days 3 hours', 20) returning id into v_s;
  insert into public.signups (shift_id, person_id, slot)
  select v_s, id, 'confirmed' from public.people where school_id = pg_temp.f('T') and email = 'ben@school-test.invalid';
  insert into public.hours_entries (school_id, person_id, kind, hours, reason, effective_at, created_by)
  select pg_temp.f('T'), id, 'manual', 1, 'test', now(), pg_temp.f('adm') from public.people where school_id = pg_temp.f('T') and email = 'cy@gmail-ish.invalid';
end $$;

select pg_temp.as_('adm');
select pg_temp.eq('undo: removes only the untouched row, keeps login, signup and hours',
  $q$select (r ->> 'removed') || '/' || (r ->> 'kept') from public.roster_import_undo({b1}) r$q$, '3/3');
select pg_temp.eq('undo: the login row stays', $q$select count(*)::text from public.people where email = 'ana.ruiz@school-test.invalid'$q$, '1');
select pg_temp.eq('undo: the signup row stays', $q$select count(*)::text from public.people where email = 'ben@school-test.invalid'$q$, '1');
select pg_temp.eq('undo: the hours row stays', $q$select count(*)::text from public.people where email = 'cy@gmail-ish.invalid'$q$, '1');
select pg_temp.eq('undo: the untouched row is gone', $q$select count(*)::text from public.people where email = 'shared@school-test.invalid' and school_id = {T}$q$, '0');
select pg_temp.eq('undo: rows that were already on the roster stay', $q$select count(*)::text from public.people where school_id = {T} and email in ('s1@pilot-test.invalid','stf@pilot-test.invalid')$q$, '2');
select pg_temp.errs('undo: twice is refused', $q$select public.roster_import_undo({b1})$q$, 'batch_already_undone');
select pg_temp.back();

-- A different batch kind cannot be undone through this door.
insert into public.batches (id, school_id, kind, created_by) values (gen_random_uuid(), pg_temp.f('T'), 'review', pg_temp.f('adm'));
select pg_temp.put('rv', (select id from public.batches where kind = 'review' and school_id = pg_temp.f('T')));
select pg_temp.as_('adm');
select pg_temp.errs('undo: another kind of batch', $q$select public.roster_import_undo({rv})$q$, 'batch_not_found');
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
  if v_fail > 0 then raise exception 'roster_import: % assertion(s) failed', v_fail; end if;
end $$;
rollback;
