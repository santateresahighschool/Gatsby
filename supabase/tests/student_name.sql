-- set_student_name (migration 20270124163000). Self-asserting, always rolls back. Addresses end in .invalid.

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

select pg_temp.try('N1 a teacher renames a student', 'ta', format('select public.set_student_name(%L, %L)', pg_temp.f('sa'), '  Ada Lovelace '), 'ok');
select pg_temp.ck('N2 the name is trimmed and saved', (select full_name from public.people where id = pg_temp.f('sa')) = 'Ada Lovelace');
select pg_temp.try('N3 the inverse puts the old name back', 'ta', format('select public.set_student_name(%L, %L)', pg_temp.f('sa'), 'Grade SA'), 'ok');
select pg_temp.ck('N4 back to the old name', (select full_name from public.people where id = pg_temp.f('sa')) = 'Grade SA');
select pg_temp.try('N5 a blank name is refused', 'ta', format('select public.set_student_name(%L, %L)', pg_temp.f('sa'), '   '), 'bad_name');
select pg_temp.try('N6 a null name is refused', 'ta', format('select public.set_student_name(%L, null)', pg_temp.f('sa')), 'bad_name');
select pg_temp.try('N7 a name over 80 characters is refused', 'ta', format('select public.set_student_name(%L, %L)', pg_temp.f('sa'), repeat('x', 81)), 'bad_name');
select pg_temp.try('N8 another school''s student is not found', 'ta', format('select public.set_student_name(%L, %L)', pg_temp.f('sb'), 'Nope Nope'), 'person_not_found');
select pg_temp.ck('N9 and stayed as it was', (select full_name from public.people where id = pg_temp.f('sb')) = 'Grade SB');
select pg_temp.try('N10 staff are not students', 'ta', format('select public.set_student_name(%L, %L)', pg_temp.f('st'), 'Nope Nope'), 'person_not_found');
select pg_temp.try('N11 a non-admin staff member is refused', 'st', format('select public.set_student_name(%L, %L)', pg_temp.f('sa'), 'Nope Nope'), 'not_a_teacher');
select pg_temp.try('N12 a student is refused', 'kid', format('select public.set_student_name(%L, %L)', pg_temp.f('sa'), 'Nope Nope'), 'not_a_teacher');

\o
\set QUIET off
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from res;
select n, name from res where not ok order by n;
do $$
declare v_fail integer;
begin
  select count(*) into v_fail from res where not ok;
  if v_fail > 0 then raise exception 'student_name: % assertion(s) failed', v_fail; end if;
end $$;
rollback;
