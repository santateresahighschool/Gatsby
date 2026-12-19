-- Same as last time (migration 20270121140100, onb3 ask D). Builds its own school and always rolls back.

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
declare v_t uuid; v_e uuid; d timestamptz := date_trunc('hour', now()) + interval '10 days';
begin
  insert into public.schools (slug, name, timezone)
  values ('prev-' || substr(md5(random()::text), 1, 10), 'Previous Test', 'America/Los_Angeles') returning id into v_t;
  perform pg_temp.put('T', v_t);
  perform pg_temp.mkp('t1', v_t, 'staff');
  update public.people set is_admin = true where id = pg_temp.f('t1');
  perform pg_temp.mkp('s1', v_t, 'student');
  perform pg_temp.mkp('s2', v_t, 'student');
  perform pg_temp.mkp('s3', v_t, 'student');
  perform pg_temp.mkp('s4', v_t, 'student');
  insert into public.events (school_id, title, credit_rule, fixed_hours, drop_in, created_by, location)
  values (v_t, 'Weekly sort', 'fixed', 2, false, pg_temp.f('t1'), 'Gym') returning id into v_e;
  perform pg_temp.mksh('wk1', v_e, v_t, d, 2, 10, 'Sorter', 'students', 'unpaid');
  perform pg_temp.mksh('wk2', v_e, v_t, d + interval '7 days', 2, 10, 'Sorter', 'students', 'unpaid');
  perform pg_temp.mksh('wk3', v_e, v_t, d + interval '14 days', 2, 10, 'Sorter', 'students', 'unpaid');
end $$;

select pg_temp.as_('t1');
select pg_temp.eq('first week: nobody before it', $q$select count(*)::text from public.previous_assignees({wk1})$q$, '0');
select pg_temp.eq('week one: asked three', $q$select jsonb_array_length(public.assign_to_shift({wk1}, array[{s1}, {s2}, {s3}]) -> 'added')::text$q$, '3');
select pg_temp.eq('week two sees week one: all three', $q$select count(*)::text from public.previous_assignees({wk2})$q$, '3');
select pg_temp.eq('week two does not see itself or later weeks', $q$select count(*)::text from public.previous_assignees({wk1})$q$, '0');
select pg_temp.back();
select pg_temp.as_('s2');
select pg_temp.eq('s2 says No to week one', $q$select public.answer_assignment((select id from public.my_assignments() where shift_id = {wk1}), 'no') ->> 'answer'$q$, 'no');
select pg_temp.back();
select pg_temp.as_('t1');
select pg_temp.eq('a No is not carried over', $q$select count(*)::text from public.previous_assignees({wk2})$q$, '2');
select pg_temp.eq('someone who just signed up counts too', $q$select (public.teacher_add_signup({wk1}, {s4})).slot$q$, 'confirmed');
select pg_temp.eq('so now three again', $q$select count(*)::text from public.previous_assignees({wk2})$q$, '3');
select pg_temp.eq('week three looks only at the nearest earlier week with anyone', $q$select count(*)::text from public.previous_assignees({wk3})$q$, '3');
select pg_temp.back();
select pg_temp.as_('s1');
select pg_temp.errs('a student cannot ask', $q$select count(*) from public.previous_assignees({wk2})$q$, 'not_allowed');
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
  if v_fail > 0 then raise exception 'previous_assignees: % assertion(s) failed', v_fail; end if;
end $$;
rollback;
