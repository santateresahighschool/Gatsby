-- switch_signup (migration 20270124100000). Self-asserting, always rolls back. Addresses end in .invalid.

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

create function pg_temp.mk(p_key text, p_school uuid) returns void language plpgsql as $$
declare v_auth uuid := gen_random_uuid(); v_id uuid;
begin
  insert into auth.users (id, aud, role, email) values (v_auth, 'authenticated', 'authenticated', p_key || '@switch-test.invalid');
  insert into public.people (school_id, auth_user_id, email, full_name, role, status, grade)
  values (p_school, v_auth, p_key || '@switch-test.invalid', p_key, 'student', 'active', 10) returning id into v_id;
  insert into fx values (p_key, v_id), ('a_' || p_key, v_auth);
end $$;

-- A shift p_h hours from now lasting p_len hours, capacity p_cap.
create function pg_temp.shift(p_key text, p_school uuid, p_h int, p_cap int) returns void language plpgsql as $$
declare v_ev uuid; v_sh uuid;
begin
  insert into public.events (school_id, title) values (p_school, p_key) returning id into v_ev;
  insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity)
  values (v_ev, p_school, now() + make_interval(hours => p_h), now() + make_interval(hours => p_h + 2), p_cap) returning id into v_sh;
  insert into fx values (p_key, v_sh);
end $$;

-- Runs fn as p_as and returns the raised code or 'ok'.
create function pg_temp.as_user(p_as text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.f('a_' || p_as))::text, true);
end $$;

create function pg_temp.up(p_as text, p_shift text) returns text language plpgsql as $$
declare r text := 'ok'; v_id uuid;
begin
  perform pg_temp.as_user(p_as);
  set local role authenticated;
  begin
    v_id := (public.sign_up(pg_temp.f(p_shift))).id;
    insert into fx values ('s_' || p_as || '_' || p_shift, v_id);
  exception when others then r := sqlerrm;
  end;
  reset role;
  return r;
end $$;

create function pg_temp.sw(p_as text, p_drop text, p_shift text, p_wait boolean default false) returns text language plpgsql as $$
declare r text := 'ok'; v_id uuid;
begin
  perform pg_temp.as_user(p_as);
  set local role authenticated;
  begin
    v_id := (public.switch_signup(pg_temp.f('s_' || p_as || '_' || p_drop), pg_temp.f(p_shift), gen_random_uuid(), p_wait)).id;
    delete from fx where k = 's_' || p_as || '_' || p_shift;
    insert into fx values ('s_' || p_as || '_' || p_shift, v_id);
  exception when others then r := sqlerrm;
  end;
  reset role;
  return r;
end $$;

create function pg_temp.active(p_who text, p_shift text) returns boolean language sql as $$
  select exists (select 1 from public.signups where person_id = pg_temp.f(p_who) and shift_id = pg_temp.f(p_shift) and state = 'active')
$$;

do $$
declare v_a uuid;
begin
  insert into public.schools (slug, name) values ('switch-' || substr(md5(random()::text), 1, 8), 'Switch A') returning id into v_a;
  perform pg_temp.mk('kid', v_a);
  perform pg_temp.mk('other', v_a);
  perform pg_temp.shift('old', v_a, 30, 5);
  perform pg_temp.shift('new', v_a, 31, 5);
  perform pg_temp.shift('full', v_a, 31, 1);
end $$;

select pg_temp.up('kid', 'old');
select pg_temp.ck('W1 the new shift clashes while the old one is held', pg_temp.up('kid', 'new') = 'overlap');
create temp table w2 as select pg_temp.sw('kid', 'old', 'new') as r;
select pg_temp.ck('W2 switch drops the old and takes the new', (select r from w2) = 'ok' and pg_temp.active('kid', 'new') and not pg_temp.active('kid', 'old'), (select r from w2));
create temp table w3 as select pg_temp.sw('kid', 'new', 'old') as r;
select pg_temp.ck('W3 switching back (Undo) restores the old', (select r from w3) = 'ok' and pg_temp.active('kid', 'old') and not pg_temp.active('kid', 'new'), (select r from w3));

select pg_temp.up('other', 'full');
create temp table w4 as select pg_temp.sw('kid', 'old', 'full') as r;
select pg_temp.ck('W4 a full shift raises shift_full and the old is kept', (select r from w4) = 'shift_full' and pg_temp.active('kid', 'old') and not pg_temp.active('kid', 'full'), (select r from w4));
create temp table w5 as select pg_temp.sw('kid', 'old', 'full', true) as r;
select pg_temp.ck('W5 a waitlist place is allowed only when asked', (select r from w5) = 'ok' and pg_temp.active('kid', 'full') and not pg_temp.active('kid', 'old'), (select r from w5));
select pg_temp.ck('W6 someone else''s signup cannot be dropped', pg_temp.sw('other', 'old', 'new') <> 'ok' and pg_temp.active('kid', 'full'));

\o
\set QUIET off
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from res;
select n, name from res where not ok order by n;
do $$
declare v_fail integer;
begin
  select count(*) into v_fail from res where not ok;
  if v_fail > 0 then raise exception 'switch_signup: % assertion(s) failed', v_fail; end if;
end $$;
rollback;
