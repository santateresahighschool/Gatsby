-- leaderboard() labels and the hide switch (migration 20270122100000). Self-asserting, always rolls back. Addresses end in .invalid.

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

create function pg_temp.mk(p_key text, p_school uuid, p_name text, p_grade int default 10) returns void language plpgsql as $$
declare v_auth uuid := gen_random_uuid(); v_id uuid;
begin
  insert into auth.users (id, aud, role, email) values (v_auth, 'authenticated', 'authenticated', p_key || '@board-test.invalid');
  insert into public.people (school_id, auth_user_id, email, full_name, role, status, grade)
  values (p_school, v_auth, p_key || '@board-test.invalid', p_name, 'student', 'active', p_grade) returning id into v_id;
  insert into fx values (p_key, v_id), ('a_' || p_key, v_auth);
end $$;

-- The label the signed-in person sees for another, or null when they are not listed.
create function pg_temp.seen(p_as text, p_who text) returns text language plpgsql as $$
declare r text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.f('a_' || p_as))::text, true);
  set local role authenticated;
  select full_name into r from public.leaderboard() where person_id = pg_temp.f(p_who);
  reset role;
  return r;
end $$;

create function pg_temp.hide(p_as text, p_hidden boolean) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.f('a_' || p_as))::text, true);
  set local role authenticated;
  perform public.set_my_board_hidden(p_hidden);
  reset role;
end $$;

do $$
declare v_a uuid;
begin
  insert into public.schools (slug, name) values ('board-' || substr(md5(random()::text), 1, 8), 'Board A') returning id into v_a;
  perform pg_temp.mk('me', v_a, 'Zed Viewer');
  perform pg_temp.mk('mary', v_a, 'Mary Ann Smith');
  perform pg_temp.mk('solo', v_a, 'Prince');
  perform pg_temp.mk('sp', v_a, '  Lee   Kim  ');
  perform pg_temp.mk('ava1', v_a, 'Ava Moore');
  perform pg_temp.mk('ava2', v_a, 'Ava Moss');
  perform pg_temp.mk('ava3', v_a, 'Ava Chen');
  perform pg_temp.mk('mail', v_a, 'kid@school.invalid');
  perform pg_temp.mk('shy', v_a, 'Shy Student');
end $$;

select pg_temp.ck('B1 last word gives the initial', pg_temp.seen('me', 'mary') = 'Mary S.', pg_temp.seen('me', 'mary'));
select pg_temp.ck('B2 one word stays one word', pg_temp.seen('me', 'solo') = 'Prince', pg_temp.seen('me', 'solo'));
select pg_temp.ck('B3 doubled and edge spaces are ignored', pg_temp.seen('me', 'sp') = 'Lee K.', pg_temp.seen('me', 'sp'));
select pg_temp.ck('B4 colliding labels grow a letter', pg_temp.seen('me', 'ava1') = 'Ava Moo.' and pg_temp.seen('me', 'ava2') = 'Ava Mos.', pg_temp.seen('me', 'ava1') || ' / ' || pg_temp.seen('me', 'ava2'));
select pg_temp.ck('B5 a unique label stays short', pg_temp.seen('me', 'ava3') = 'Ava C.', pg_temp.seen('me', 'ava3'));
select pg_temp.ck('B6 an email in place of a name is not shown', pg_temp.seen('me', 'mail') = 'Someone', pg_temp.seen('me', 'mail'));
select pg_temp.hide('shy', true);
select pg_temp.ck('B7 a hidden student reads Someone to others', pg_temp.seen('me', 'shy') = 'Someone', pg_temp.seen('me', 'shy'));
select pg_temp.ck('B8 and sees their own label', pg_temp.seen('shy', 'shy') = 'Shy S.', pg_temp.seen('shy', 'shy'));
select pg_temp.hide('shy', false);
select pg_temp.ck('B9 showing again restores the label', pg_temp.seen('me', 'shy') = 'Shy S.', pg_temp.seen('me', 'shy'));

\o
\set QUIET off
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from res;
select n, name from res where not ok order by n;
do $$
declare v_fail integer;
begin
  select count(*) into v_fail from res where not ok;
  if v_fail > 0 then raise exception 'leaderboard_names: % assertion(s) failed', v_fail; end if;
end $$;
rollback;
