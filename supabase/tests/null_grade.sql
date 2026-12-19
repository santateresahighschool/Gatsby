-- A student with no grade is refused by a grade-limited shift, and can set their own grade once (migration 20270123100000).
-- Self-asserting, always rolls back. Addresses end in .invalid.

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

create function pg_temp.try(p_name text, p_as text, p_sql text, p_expected text) returns void language plpgsql as $$
declare r text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.f('a_' || p_as))::text, true);
  set local role authenticated;
  begin execute p_sql; r := 'ok'; exception when others then r := sqlerrm; end;
  reset role;
  perform pg_temp.ck(p_name, r = p_expected, 'got ' || r || ', want ' || p_expected);
end $$;

create function pg_temp.mkp(p_key text, p_school uuid, p_role text, p_grade integer default null, p_admin boolean default false) returns void language plpgsql as $$
declare v_auth uuid := gen_random_uuid(); v_id uuid;
begin
  insert into auth.users (id, aud, role, email) values (v_auth, 'authenticated', 'authenticated', p_key || '@null-grade.invalid');
  insert into public.people (school_id, auth_user_id, email, full_name, role, status, grade, is_admin)
  values (p_school, v_auth, p_key || '@null-grade.invalid', 'Grade ' || upper(p_key), p_role, 'active', p_grade, p_admin)
  returning id into v_id;
  insert into fx values (p_key, v_id), ('a_' || p_key, v_auth);
end $$;

do $$
declare v_a uuid; v_ev uuid; v_sh uuid;
begin
  insert into public.schools (slug, name) values ('ng-a-' || substr(md5(random()::text), 1, 8), 'Grade A') returning id into v_a;
  perform pg_temp.mkp('blank', v_a, 'student');
  perform pg_temp.mkp('ten', v_a, 'student', 10);
  perform pg_temp.mkp('t', v_a, 'staff', null, true);
  insert into fx values ('school', v_a);
  insert into public.events (school_id, title, location, credit_rule, fixed_hours, created_by)
  values (v_a, 'Nines Night', 'Gym', 'fixed', 2, pg_temp.f('t')) returning id into v_ev;
  insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity, role_name, grades)
  values (v_ev, v_a, now() + interval '2 days', now() + interval '2 days 2 hours', 5, 'Usher', '{9}') returning id into v_sh;
  insert into fx values ('shift9', v_sh);
  insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity, role_name)
  values (v_ev, v_a, now() + interval '3 days', now() + interval '3 days 2 hours', 5, 'Anyone') returning id into v_sh;
  insert into fx values ('shiftAll', v_sh);
end $$;

select pg_temp.try('N1 a student with no grade is refused a grade-limited shift', 'blank', format('select public.sign_up(%L)', pg_temp.f('shift9')), 'grade_not_allowed');
select pg_temp.try('N2 a grade 10 student is refused a grade 9 shift', 'ten', format('select public.sign_up(%L)', pg_temp.f('shift9')), 'grade_not_allowed');
select pg_temp.try('N3 a student with no grade can still sign up to an open shift', 'blank', format('select public.sign_up(%L)', pg_temp.f('shiftAll')), 'ok');
select pg_temp.try('N4 a grade the school does not offer is refused', 'blank', 'select public.set_my_grade(3::smallint)', 'grade_not_offered');
select pg_temp.try('N5 staff cannot set a grade', 't', 'select public.set_my_grade(9::smallint)', 'not_a_student');
select pg_temp.try('N6 a student gives their grade', 'blank', 'select public.set_my_grade(9::smallint)', 'ok');
select pg_temp.ck('N7 and it is saved', (select grade from public.people where id = pg_temp.f('blank')) = 9);
select pg_temp.try('N8 now the grade 9 shift takes them', 'blank', format('select public.sign_up(%L)', pg_temp.f('shift9')), 'ok');
select pg_temp.try('N9 a second call changes nothing', 'blank', 'select public.set_my_grade(12::smallint)', 'ok');
select pg_temp.ck('N10 the grade stayed 9', (select grade from public.people where id = pg_temp.f('blank')) = 9);
select pg_temp.ck('N11 the kiosk scan no longer lets a null grade through', position('not coalesce(p_person.grade = any (s.grades), false)' in pg_get_functiondef('public._scan_core(public.people,uuid,uuid,timestamptz,text,text,uuid,boolean,text[])'::regprocedure)) > 0);

\o
\set QUIET off
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from res;
select n, name from res where not ok order by n;
do $$
declare v_fail integer;
begin
  select count(*) into v_fail from res where not ok;
  if v_fail > 0 then raise exception 'null_grade: % assertion(s) failed', v_fail; end if;
end $$;
rollback;
