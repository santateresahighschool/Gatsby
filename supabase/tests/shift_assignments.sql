-- Shift assignments (migration 20270121120500, onb3 ask D). Builds its own school and always rolls back.
-- Addresses end in @pilot-test.invalid.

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
  values ('assign-' || substr(md5(random()::text), 1, 10), 'Assign Test', 'America/Los_Angeles') returning id into v_t;
  perform pg_temp.put('T', v_t);
  perform pg_temp.mkp('t1', v_t, 'staff');
  update public.people set is_admin = true where id = pg_temp.f('t1');
  perform pg_temp.mkp('k1', v_t, 'staff');
  perform pg_temp.mkp('s1', v_t, 'student');
  perform pg_temp.mkp('s2', v_t, 'student');
  perform pg_temp.mkp('s3', v_t, 'student');
  insert into public.events (school_id, title, credit_rule, fixed_hours, drop_in, created_by, location)
  values (v_t, 'Toy drive', 'fixed', 2, false, pg_temp.f('t1'), 'Gym') returning id into v_e;
  perform pg_temp.put('E', v_e);
  perform pg_temp.mksh('open', v_e, v_t, d, 2, 5, 'Sorter', 'students', 'unpaid');
  perform pg_temp.mksh('clash', v_e, v_t, d + interval '1 hour', 2, 5, 'Packer', 'students', 'unpaid');
  perform pg_temp.mksh('one', v_e, v_t, d + interval '1 day', 2, 1, 'Greeter', 'students', 'unpaid');
  perform pg_temp.mksh('walkin', v_e, v_t, d + interval '3 days', 2, 5, 'Walker', 'students', 'unpaid');
  perform pg_temp.mksh('staffy', v_e, v_t, d + interval '2 days', 2, 3, 'Gate', 'staff', 'paid');
end $$;

-- ===================================================================== who may assign

select pg_temp.as_('s1');
select pg_temp.errs('a student cannot assign', $q$select public.assign_to_shift({open}, array[{s2}])$q$, 'not_allowed');
select pg_temp.errs('a student cannot list who was asked', $q$select count(*) from public.shift_assignment_list({open})$q$, 'not_allowed');
select pg_temp.back();

select pg_temp.as_('t1');
select pg_temp.eq('assign: two students added', $q$select jsonb_array_length(public.assign_to_shift({open}, array[{s1}, {s2}]) -> 'added')::text$q$, '2');
select pg_temp.eq('assign: asking twice skips with a reason',
  $q$select (public.assign_to_shift({open}, array[{s1}]) -> 'skipped' -> 0 ->> 'reason')$q$, 'already_assigned');
select pg_temp.eq('assign: a student is skipped on a staff shift',
  $q$select (public.assign_to_shift({staffy}, array[{s1}, {k1}]) -> 'skipped' -> 0 ->> 'reason')$q$, 'wrong_audience');
select pg_temp.errs('assign: nobody named', $q$select public.assign_to_shift({open}, array[]::uuid[])$q$, 'no_people');
select pg_temp.eq('list: pending first, names come through',
  $q$select string_agg(name || ':' || answer, ',' order by name) from public.shift_assignment_list({open})$q$, 'Roles S1:pending,Roles S2:pending');
select pg_temp.eq('assignable: staff shift offers staff only',
  $q$select string_agg(distinct role, ',') from public.assignable_people({staffy})$q$, 'staff');
select pg_temp.back();

-- ===================================================================== answering

select pg_temp.as_('s3');
select pg_temp.eq('mine: nothing waiting for someone not asked', $q$select count(*)::text from public.my_assignments()$q$, '0');
select pg_temp.back();

select pg_temp.as_('s1');
select pg_temp.eq('mine: the assignment is waiting, with the assigner first name',
  $q$select title || '/' || assigned_by from public.my_assignments() where shift_id = {open}$q$, 'Toy drive/Roles');
select pg_temp.put('a_open_s1', pg_temp.val($q$select id::text from public.my_assignments() where shift_id = {open}$q$)::uuid);
select pg_temp.errs('answer: gibberish', $q$select public.answer_assignment({a_open_s1}, 'sure')$q$, 'bad_answer');
select pg_temp.eq('maybe: recorded, no signup', $q$select public.answer_assignment({a_open_s1}, 'maybe') ->> 'answer' || '/' || (select count(*) from public.signups where shift_id = {open} and person_id = {s1})$q$, 'maybe/0');
select pg_temp.eq('maybe: still shows as waiting', $q$select count(*)::text from public.my_assignments()$q$, '1');
select pg_temp.eq('yes: confirmed', $q$select public.answer_assignment({a_open_s1}, 'yes', 'text') ->> 'slot'$q$, 'confirmed');
select pg_temp.eq('yes: remembers it came by text', $q$select answered_via from public.shift_assignments where id = {a_open_s1}$q$, 'text');
select pg_temp.eq('yes: signed up through the door', $q$select slot from public.signups where shift_id = {open} and person_id = {s1} and state = 'active'$q$, 'confirmed');
select pg_temp.eq('yes: leaves the waiting list', $q$select count(*)::text from public.my_assignments()$q$, '0');
select pg_temp.eq('no after yes: answered no', $q$select public.answer_assignment({a_open_s1}, 'no') ->> 'answer'$q$, 'no');
select pg_temp.eq('no after yes: the signup is dropped', $q$select count(*)::text from public.signups where shift_id = {open} and person_id = {s1} and state = 'active'$q$, '0');
select pg_temp.back();

select pg_temp.as_('s2');
select pg_temp.put('a_open_s2', pg_temp.val($q$select id::text from public.my_assignments() where shift_id = {open}$q$)::uuid);
select pg_temp.put('g_s2', pg_temp.val($q$select (public.sign_up({open})).id::text$q$)::uuid);
select pg_temp.eq('own signup answers yes by itself', $q$select answer from public.shift_assignments where id = {a_open_s2}$q$, 'yes');
select pg_temp.eq('own drop: cancelled', $q$select (public.cancel_signup({g_s2})).state$q$, 'cancelled');
select pg_temp.eq('own drop answers no', $q$select answer from public.shift_assignments where id = {a_open_s2}$q$, 'no');
select pg_temp.back();

select pg_temp.as_('s3');
select pg_temp.errs('answer: only the person asked', $q$select public.answer_assignment({a_open_s1}, 'yes')$q$, 'assignment_not_found');
select pg_temp.back();

-- A full shift: the second Yes waitlists, and overlapping shifts refuse a second Yes.
select pg_temp.as_('t1');
select pg_temp.eq('full: two asked for one seat', $q$select jsonb_array_length(public.assign_to_shift({one}, array[{s1}, {s2}]) -> 'added')::text$q$, '2');
select pg_temp.eq('clash: asked for an overlapping shift', $q$select jsonb_array_length(public.assign_to_shift({clash}, array[{s3}]) -> 'added')::text$q$, '1');
select pg_temp.back();
-- ===================================================================== undo

select pg_temp.as_('t1');
select pg_temp.eq('unassign: removes the rows', $q$select public.unassign_from_shift(array(select id from public.shift_assignments where shift_id = {one}))::text$q$, '2');
select pg_temp.eq('unassign: nothing left on the shift', $q$select count(*)::text from public.shift_assignment_list({one})$q$, '0');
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
  if v_fail > 0 then raise exception 'shift_assignments: % assertion(s) failed', v_fail; end if;
end $$;
rollback;
