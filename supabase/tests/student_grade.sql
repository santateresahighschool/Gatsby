-- set_student_grade (migration 20270109150000). Self-asserting, always rolls back. Addresses end in .invalid.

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
  insert into auth.users (id, aud, role, email) values (v_auth, 'authenticated', 'authenticated', p_key || '@grade-test.invalid');
  insert into public.people (school_id, auth_user_id, email, full_name, role, status, grade, is_admin)
  values (p_school, v_auth, p_key || '@grade-test.invalid', 'Grade ' || upper(p_key), p_role, 'active',
          case when p_role = 'student' then 10 end, p_admin)
  returning id into v_id;
  insert into fx values (p_key, v_id), ('a_' || p_key, v_auth);
end $$;

do $$
declare v_a uuid; v_b uuid;
begin
  insert into public.schools (slug, name) values ('grade-a-' || substr(md5(random()::text), 1, 8), 'Grade A') returning id into v_a;
  insert into public.schools (slug, name) values ('grade-b-' || substr(md5(random()::text), 1, 8), 'Grade B') returning id into v_b;
  perform pg_temp.mkp('ta', v_a, 'staff', true);
  perform pg_temp.mkp('sa', v_a, 'student');
  perform pg_temp.mkp('sb', v_b, 'student');
  perform pg_temp.mkp('tb', v_b, 'staff', true);
  perform pg_temp.mkp('st', v_a, 'staff');
  perform pg_temp.mkp('kid', v_a, 'student');
end $$;

select pg_temp.try('G1 a teacher sets a grade', 'ta', format('select public.set_student_grade(%L, 11::smallint)', pg_temp.f('sa')), 'ok');
select pg_temp.ck('G2 the grade changed', (select grade from public.people where id = pg_temp.f('sa')) = 11);
select pg_temp.try('G3 the inverse puts it back', 'ta', format('select public.set_student_grade(%L, 10::smallint)', pg_temp.f('sa')), 'ok');
select pg_temp.ck('G4 back to the old grade', (select grade from public.people where id = pg_temp.f('sa')) = 10);
select pg_temp.try('G5 a grade the school does not offer is refused', 'ta', format('select public.set_student_grade(%L, 3::smallint)', pg_temp.f('sa')), 'grade_not_offered');
select pg_temp.try('G6 a null grade is refused', 'ta', format('select public.set_student_grade(%L, null)', pg_temp.f('sa')), 'grade_not_offered');
select pg_temp.try('G7 another school''s student is not found', 'ta', format('select public.set_student_grade(%L, 12::smallint)', pg_temp.f('sb')), 'person_not_found');
select pg_temp.ck('G8 and stayed as it was', (select grade from public.people where id = pg_temp.f('sb')) = 10);
select pg_temp.try('G9 staff are not students', 'ta', format('select public.set_student_grade(%L, 12::smallint)', pg_temp.f('st')), 'person_not_found');
select pg_temp.try('G10 a non-admin staff member is refused', 'st', format('select public.set_student_grade(%L, 12::smallint)', pg_temp.f('sa')), 'not_a_teacher');
select pg_temp.try('G11 a student is refused', 'kid', format('select public.set_student_grade(%L, 12::smallint)', pg_temp.f('sa')), 'not_a_teacher');

\o
\set QUIET off
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from res;
select n, name from res where not ok order by n;
do $$
declare v_fail integer;
begin
  select count(*) into v_fail from res where not ok;
  if v_fail > 0 then raise exception 'student_grade: % assertion(s) failed', v_fail; end if;
end $$;
rollback;
