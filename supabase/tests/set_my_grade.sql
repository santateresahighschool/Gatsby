-- set_my_grade (migration 20270122150000). Self-asserting, always rolls back. Addresses end in .invalid.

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

create function pg_temp.mk(p_key text, p_school uuid, p_role text) returns void language plpgsql as $$
declare v_auth uuid := gen_random_uuid(); v_id uuid;
begin
  insert into auth.users (id, aud, role, email) values (v_auth, 'authenticated', 'authenticated', p_key || '@grade-test.invalid');
  insert into public.people (school_id, auth_user_id, email, full_name, role, status, grade)
  values (p_school, v_auth, p_key || '@grade-test.invalid', p_key, p_role, 'active', case when p_role = 'student' then 10 end) returning id into v_id;
  insert into fx values (p_key, v_id), ('a_' || p_key, v_auth);
end $$;

-- Calls set_my_grade as p_as (null for signed out) and returns 'ok' or the raised code.
create function pg_temp.try(p_as text, p_grade int) returns text language plpgsql as $$
declare r text := 'ok';
begin
  perform set_config('request.jwt.claims', case when p_as is null then '' else json_build_object('sub', pg_temp.f('a_' || p_as))::text end, true);
  set local role authenticated;
  begin
    perform public.set_my_grade(p_grade);
  exception when others then r := sqlerrm;
  end;
  reset role;
  return r;
end $$;

do $$
declare v_a uuid;
begin
  insert into public.schools (slug, name) values ('grade-' || substr(md5(random()::text), 1, 8), 'Grade A') returning id into v_a;
  perform pg_temp.mk('kid', v_a, 'student');
  perform pg_temp.mk('other', v_a, 'student');
  perform pg_temp.mk('adv', v_a, 'staff');
end $$;

create temp table g1 as select pg_temp.try('kid', 12) as r;
select pg_temp.ck('G1 a student changes their own grade', (select r from g1) = 'ok' and (select grade from public.people where id = pg_temp.f('kid')) = 12, (select r from g1));
select pg_temp.ck('G2 nobody else changes', (select grade from public.people where id = pg_temp.f('other')) = 10);
select pg_temp.ck('G3 signed out raises not_signed_in', pg_temp.try(null, 11) = 'not_signed_in', pg_temp.try(null, 11));
select pg_temp.ck('G4 staff raise not_a_student', pg_temp.try('adv', 11) = 'not_a_student', pg_temp.try('adv', 11));
select pg_temp.ck('G5 out of range raises bad_grade', pg_temp.try('kid', 8) = 'bad_grade' and pg_temp.try('kid', null) = 'bad_grade', pg_temp.try('kid', 8));

\o
\set QUIET off
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from res;
select n, name from res where not ok order by n;
do $$
declare v_fail integer;
begin
  select count(*) into v_fail from res where not ok;
  if v_fail > 0 then raise exception 'set_my_grade: % assertion(s) failed', v_fail; end if;
end $$;
rollback;
