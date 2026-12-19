-- request_hours with a request id (migration 20270122120000). Self-asserting, always rolls back. Addresses end in .invalid.

\set ON_ERROR_STOP on
\set QUIET on
begin;
\o /dev/null

create temp table res (n serial primary key, name text not null, ok boolean not null);
create temp table fx (k text primary key, v uuid not null);
grant all on res, fx to public;
grant all on sequence res_n_seq to public;

create function pg_temp.ck(p_name text, p_ok boolean, p_detail text default null) returns void language plpgsql as $$
begin
  insert into res (name, ok) values (p_name, coalesce(p_ok, false));
  if not coalesce(p_ok, false) then raise warning 'FAIL: % %', p_name, coalesce('[' || p_detail || ']', ''); end if;
end $$;

create function pg_temp.f(p_key text) returns uuid language sql as $$ select v from fx where k = p_key $$;

-- Runs a call as one signed-in person and names the error it raised, or 'ok'.
create function pg_temp.try(p_name text, p_as text, p_sql text, p_expected text) returns void language plpgsql as $$
declare r text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.f('a_' || p_as))::text, true);
  set local role authenticated;
  begin execute p_sql; r := 'ok'; exception when others then r := sqlerrm; end;
  reset role;
  perform pg_temp.ck(p_name, r = p_expected, 'got ' || r || ', want ' || p_expected);
end $$;

create function pg_temp.mkp(p_key text, p_school uuid, p_role text, p_admin boolean default false) returns void language plpgsql as $$
declare v_auth uuid := gen_random_uuid(); v_id uuid;
begin
  insert into auth.users (id, aud, role, email) values (v_auth, 'authenticated', 'authenticated', p_key || '@hours-once.invalid');
  insert into public.people (school_id, auth_user_id, email, full_name, role, status, grade, is_admin)
  values (p_school, v_auth, p_key || '@hours-once.invalid', 'Hours ' || upper(p_key), p_role, 'active',
          case when p_role = 'student' then 10 end, p_admin)
  returning id into v_id;
  insert into fx values (p_key, v_id), ('a_' || p_key, v_auth);
end $$;

do $$
declare v_a uuid;
begin
  insert into public.schools (slug, name) values ('hrs-a-' || substr(md5(random()::text), 1, 8), 'Hours A') returning id into v_a;
  perform pg_temp.mkp('sa', v_a, 'student');
  perform pg_temp.mkp('sb', v_a, 'student');
  perform pg_temp.mkp('ta', v_a, 'staff', true);
end $$;

select pg_temp.try('H1 a student files a request', 'sa', $q$select public.request_hours(1.5, 'Food drive', '11111111-1111-4111-8111-111111111111')$q$, 'ok');
select pg_temp.try('H2 the same id again is not an error', 'sa', $q$select public.request_hours(1.5, 'Food drive', '11111111-1111-4111-8111-111111111111')$q$, 'ok');
select pg_temp.ck('H3 and still one request', (select count(*) from public.hours_requests where client_request_id = '11111111-1111-4111-8111-111111111111') = 1);
select pg_temp.try('H4 a new id files a second request', 'sa', $q$select public.request_hours(1.5, 'Food drive', '22222222-2222-4222-8222-222222222222')$q$, 'ok');
select pg_temp.ck('H5 two requests now', (select count(*) from public.hours_requests where person_id = pg_temp.f('sa')) = 2);
select pg_temp.try('H6 another student can use the same id', 'sb', $q$select public.request_hours(1, 'Other', '11111111-1111-4111-8111-111111111111')$q$, 'ok');
select pg_temp.ck('H7 for themselves', (select count(*) from public.hours_requests where person_id = pg_temp.f('sb')) = 1);
select pg_temp.try('H8 staff are refused', 'ta', $q$select public.request_hours(1, 'Nope', '33333333-3333-4333-8333-333333333333')$q$, 'not_a_student');
select pg_temp.try('H9 the two-argument call still works', 'sa', $q$select public.request_hours(1, 'Old path')$q$, 'ok');

\o
\set QUIET off
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from res;
select n, name from res where not ok order by n;
do $$
declare v_fail integer;
begin
  select count(*) into v_fail from res where not ok;
  if v_fail > 0 then raise exception 'request_hours_once: % assertion(s) failed', v_fail; end if;
end $$;
rollback;
