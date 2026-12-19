-- bulk_add_hours with an optional reason (migration 20270120101500). Self-asserting, always rolls back. Addresses end in .invalid.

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
  insert into auth.users (id, aud, role, email) values (v_auth, 'authenticated', 'authenticated', p_key || '@hrs-test.invalid');
  insert into public.people (school_id, auth_user_id, email, full_name, role, status, grade, is_admin)
  values (p_school, v_auth, p_key || '@hrs-test.invalid', 'Hrs ' || upper(p_key), p_role, 'active',
          case when p_role = 'student' then 10 end, p_admin)
  returning id into v_id;
  insert into fx values (p_key, v_id), ('a_' || p_key, v_auth);
end $$;

do $$
declare v_a uuid;
begin
  insert into public.schools (slug, name) values ('hrs-a-' || substr(md5(random()::text), 1, 8), 'Hrs A') returning id into v_a;
  insert into public.terms (school_id, name, starts_on, ends_on) values (v_a, 'Test', '2020-01-01', '2099-12-31');
  perform pg_temp.mkp('ta', v_a, 'staff', true);
  perform pg_temp.mkp('sa', v_a, 'student');
  perform pg_temp.mkp('kid', v_a, 'student');
end $$;

select pg_temp.try('H1 a blank reason is accepted', 'ta', format('select public.bulk_add_hours(gen_random_uuid(), array[%L]::uuid[], 1.5, %L)', pg_temp.f('sa'), '  '), 'ok');
select pg_temp.ck('H2 a blank reason reads as added by the adviser', exists (select 1 from public.hours_entries where person_id = pg_temp.f('sa') and hours = 1.5 and reason = 'Hours added by your adviser'));
select pg_temp.try('H3 a negative blank reason reads as adjusted', 'ta', format('select public.bulk_add_hours(gen_random_uuid(), array[%L]::uuid[], -1, null)', pg_temp.f('sa')), 'ok');
select pg_temp.ck('H4 and says adjusted', exists (select 1 from public.hours_entries where person_id = pg_temp.f('sa') and hours = -1 and reason = 'Hours adjusted by your adviser'));
select pg_temp.try('H5 a given reason is kept trimmed', 'ta', format('select public.bulk_add_hours(gen_random_uuid(), array[%L]::uuid[], 2, %L)', pg_temp.f('sa'), '  Poster night  '), 'ok');
select pg_temp.ck('H6 as written', exists (select 1 from public.hours_entries where person_id = pg_temp.f('sa') and hours = 2 and reason = 'Poster night'));
select pg_temp.try('H7 zero hours are still refused', 'ta', format('select public.bulk_add_hours(gen_random_uuid(), array[%L]::uuid[], 0, %L)', pg_temp.f('sa'), 'x'), 'bad_hours');
select pg_temp.try('H8 a student is refused', 'kid', format('select public.bulk_add_hours(gen_random_uuid(), array[%L]::uuid[], 1, %L)', pg_temp.f('sa'), 'x'), 'not_a_teacher');

\o
\set QUIET off
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from res;
select n, name from res where not ok order by n;
do $$
declare v_fail integer;
begin
  select count(*) into v_fail from res where not ok;
  if v_fail > 0 then raise exception 'hours_reason: % assertion(s) failed', v_fail; end if;
end $$;
rollback;
