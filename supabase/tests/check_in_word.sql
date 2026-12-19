-- Check-in word (migration 20270121103300, onb3 ask D). Builds its own school and always rolls back.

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
declare v_t uuid; v_e uuid;
begin
  insert into public.schools (slug, name, timezone)
  values ('word-' || substr(md5(random()::text), 1, 10), 'Word Test', 'America/Los_Angeles') returning id into v_t;
  perform pg_temp.put('T', v_t);
  perform pg_temp.mkp('t1', v_t, 'staff');
  update public.people set is_admin = true where id = pg_temp.f('t1');
  perform pg_temp.mkp('s1', v_t, 'student');
  perform pg_temp.mkp('s2', v_t, 'student');
  perform pg_temp.mkp('s3', v_t, 'student');
  perform pg_temp.mkp('s4', v_t, 'student');
  insert into public.events (school_id, title, credit_rule, fixed_hours, drop_in, created_by, location)
  values (v_t, 'Door duty', 'fixed', 2, false, pg_temp.f('t1'), 'Gym') returning id into v_e;
  perform pg_temp.put('E', v_e);
  perform pg_temp.mksh('live', v_e, v_t, now() - interval '10 minutes', 2, 10, 'Door', 'students', 'unpaid');
end $$;
select pg_temp.as_('t1');
select (public.teacher_add_signup(pg_temp.f('live'), pg_temp.f(k))).id from (values ('s1'), ('s3'), ('s4')) v(k);
select pg_temp.back();

create function pg_temp.word_of(p_shift uuid) returns text language sql security definer as $$
  select word from public.shift_check_words where shift_id = p_shift $$;
create function pg_temp.in_pool(p_word text) returns boolean language sql security definer as $$
  select p_word = any (public._check_words()) $$;
create function pg_temp.rows_for(p_shift uuid) returns bigint language sql security definer as $$
  select count(*) from public.shift_check_words where shift_id = p_shift $$;
create function pg_temp.other_word(p_shift uuid) returns text language sql security definer as $$
  select x from unnest(public._check_words()) x where x <> (select word from public.shift_check_words where shift_id = p_shift) limit 1 $$;

-- ===================================================================== the adviser's word

select pg_temp.eq('pool: 24 distinct words', $q$select cardinality(public._check_words())::text || '/' || (select count(distinct x) from unnest(public._check_words()) x)::text$q$, '24/24');
select pg_temp.as_('s1');
select pg_temp.errs('a student cannot ask for the word', $q$select public.shift_check_word({live})$q$, 'not_allowed');
select pg_temp.eq('before a word is up there are no choices', $q$select cardinality(public.check_in_choices({live}))::text$q$, '0');
select pg_temp.eq('before a word is up, tapping says so', $q$select public.check_in_word({live}, 'apple') ->> 'error'$q$, 'no_word');
select pg_temp.back();

select pg_temp.as_('t1');
select pg_temp.eq('adviser: a word is made', $q$select pg_temp.in_pool(public.shift_check_word({live}))::text$q$, 'true');
select pg_temp.eq('adviser: asking again gives the same word', $q$select (public.shift_check_word({live}) = pg_temp.word_of({live}))::text$q$, 'true');
select pg_temp.eq('adviser: a new word is a different word', $q$select (public.shift_check_word({live}, true) <> '')::text || '/' || pg_temp.rows_for({live})$q$, 'true/1');
select pg_temp.back();

-- ===================================================================== what a student sees

select pg_temp.as_('s1');
select pg_temp.eq('choices: four, with the word among them',
  $q$select cardinality(public.check_in_choices({live}))::text || '/' || (pg_temp.word_of({live}) = any (public.check_in_choices({live})))::text$q$, '4/true');
select pg_temp.eq('choices: the same four in the same order every time', $q$select (public.check_in_choices({live}) = public.check_in_choices({live}))::text$q$, 'true');
select pg_temp.back();
select pg_temp.as_('s2');
select pg_temp.eq('choices: nothing for someone not on the shift', $q$select cardinality(public.check_in_choices({live}))::text$q$, '0');
select pg_temp.back();

-- ===================================================================== a paused check-in hides the pictures

select pg_temp.back();
insert into public.shift_secrets (shift_id, kiosk_paused_at) values (pg_temp.f('live'), now())
  on conflict (shift_id) do update set kiosk_paused_at = now();
select pg_temp.as_('s1');
select pg_temp.eq('paused: no choices', $q$select cardinality(public.check_in_choices({live}))::text$q$, '0');
select pg_temp.eq('paused: tapping says so', $q$select public.check_in_word({live}, pg_temp.word_of({live})) ->> 'error'$q$, 'paused');
select pg_temp.back();
update public.shift_secrets set kiosk_paused_at = null where shift_id = pg_temp.f('live');

-- ===================================================================== tapping

select pg_temp.as_('s1');
select pg_temp.eq('tap: the right word checks in', $q$select public.check_in_word({live}, pg_temp.word_of({live})) ->> 'status'$q$, 'in');
select pg_temp.eq('tap: the session says it came by word', $q$select method from public.sessions where person_id = {s1} and shift_id = {live}$q$, 'word');
select pg_temp.eq('tap: a second tap right away is the same check-in', $q$select public.check_in_word({live}, pg_temp.word_of({live})) ->> 'status'$q$, 'just_in');
select pg_temp.back();

select pg_temp.as_('s3');
select pg_temp.eq('miss: the first wrong tap says one try is left', $q$select public.check_in_word({live}, pg_temp.other_word({live}))::text$q$, '{"ok": false, "left": 1, "error": "wrong_word"}');
select pg_temp.eq('miss: right after a miss still checks in', $q$select public.check_in_word({live}, pg_temp.word_of({live})) ->> 'status'$q$, 'in');
select pg_temp.eq('miss: and is marked for review', $q$select ('word_guess' = any (attention_reasons))::text from public.sessions where person_id = {s3} and shift_id = {live}$q$, 'true');
select pg_temp.back();

select pg_temp.as_('s4');
select pg_temp.eq('miss: second wrong tap', $q$select public.check_in_word({live}, pg_temp.other_word({live})) ->> 'left'$q$, '1');
select pg_temp.eq('miss: third', $q$select public.check_in_word({live}, pg_temp.other_word({live})) ->> 'left'$q$, '0');
select pg_temp.eq('lockout: even the right word waits', $q$select public.check_in_word({live}, pg_temp.word_of({live})) ->> 'error'$q$, 'rate_limited');
select pg_temp.eq('lockout: no session was made', $q$select count(*)::text from public.sessions where person_id = {s4}$q$, '0');
select pg_temp.back();

-- ===================================================================== the adviser's count

select pg_temp.as_('s2');
select pg_temp.errs('count: a student cannot read the door', $q$select public.word_door_counts({live})$q$, 'not_allowed');
select pg_temp.back();
select pg_temp.as_('t1');
select pg_temp.eq('count: here, out and expected', $q$select (public.word_door_counts({live}) ->> 'here') || '/' || (public.word_door_counts({live}) ->> 'out') || '/' || (public.word_door_counts({live}) ->> 'expected')$q$, '2/0/3');
select pg_temp.eq('count: arrivals read First L.', $q$select public.word_door_counts({live}) -> 'recent' ->> 0$q$, 'Roles S.');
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
  if v_fail > 0 then raise exception 'check_in_word: % assertion(s) failed', v_fail; end if;
end $$;
rollback;
