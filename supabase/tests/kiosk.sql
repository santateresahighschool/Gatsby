-- Kiosk, scan, pass and honest auto-close backend test (migrations 20261227100000 and 20261227100100).
-- One self-asserting script: builds its own school, people, rooms and shifts, checks every rule, prints a
-- summary and always rolls back. Time is simulated by back-dating rows, because now() is frozen inside the
-- transaction. Run from the repo root against a database with every migration applied:
--   psql "$DATABASE_URL" -f supabase/tests/kiosk.sql
-- Addresses end in @kiosk-test.invalid. Any failed assertion ends the script with an error after the summary.

\set ON_ERROR_STOP on
\set QUIET on
begin;
\o /dev/null

-- ===================================================================== harness

create temp table res (n serial primary key, name text not null, ok boolean not null);
create temp table fx (k text primary key, v uuid not null);
create temp table jv (k text primary key, v jsonb);
grant all on res, fx, jv to public;
grant all on sequence res_n_seq to public;

create function pg_temp.ck(p_name text, p_ok boolean, p_detail text default null) returns void
language plpgsql as $$
begin
  insert into res (name, ok) values (p_name, coalesce(p_ok, false));
  if not coalesce(p_ok, false) then
    raise warning 'FAIL: % %', p_name, coalesce('[' || p_detail || ']', '');
  end if;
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

-- Replaces {key} with the quoted uuid stored under that key.
create function pg_temp.sub(p_sql text) returns text language plpgsql as $$
declare r record; s text := p_sql;
begin
  for r in select k, v from fx order by length(k) desc loop
    s := replace(s, '{' || r.k || '}', quote_literal(r.v::text) || '::uuid');
  end loop;
  return s;
end $$;

-- First column of the first row as text, run as the current role.
create function pg_temp.val(p_sql text) returns text language plpgsql as $$
declare r text;
begin
  execute pg_temp.sub(p_sql) into r;
  return r;
end $$;

-- The error message, or null when the statement succeeds.
create function pg_temp.err(p_sql text) returns text language plpgsql as $$
begin
  execute pg_temp.sub(p_sql);
  return null;
exception when others then
  return sqlerrm;
end $$;

create function pg_temp.t(p_name text, p_sql text) returns void language plpgsql as $$
declare r text;
begin
  r := pg_temp.val(p_sql);
  perform pg_temp.ck(p_name, r = 'true', 'got ' || coalesce(r, 'null'));
exception when others then
  perform pg_temp.ck(p_name, false, 'error: ' || sqlerrm);
end $$;

create function pg_temp.eq(p_name text, p_sql text, p_expected text) returns void language plpgsql as $$
declare r text;
begin
  r := pg_temp.val(p_sql);
  perform pg_temp.ck(p_name, r is not distinct from p_expected,
                     'got ' || coalesce(r, 'null') || ', want ' || coalesce(p_expected, 'null'));
exception when others then
  perform pg_temp.ck(p_name, false, 'error: ' || sqlerrm);
end $$;

create function pg_temp.errs(p_name text, p_sql text, p_expected text) returns void language plpgsql as $$
declare r text;
begin
  r := pg_temp.err(p_sql);
  perform pg_temp.ck(p_name, r is not distinct from p_expected,
                     'got ' || coalesce(r, 'no error') || ', want ' || coalesce(p_expected, 'no error'));
end $$;

create function pg_temp.errl(p_name text, p_sql text, p_pattern text) returns void language plpgsql as $$
declare r text;
begin
  r := pg_temp.err(p_sql);
  perform pg_temp.ck(p_name, r like p_pattern, 'got ' || coalesce(r, 'no error') || ', want like ' || p_pattern);
end $$;

-- Stores a statement's single text result (json) for later assertions.
create function pg_temp.runj(p_key text, p_sql text) returns void language plpgsql as $$
declare r text;
begin
  begin
    execute pg_temp.sub(p_sql) into r;
    insert into jv (k, v) values (p_key, r::jsonb) on conflict (k) do update set v = excluded.v;
  exception when others then
    insert into jv (k, v) values (p_key, jsonb_build_object('error', sqlerrm))
      on conflict (k) do update set v = excluded.v;
  end;
end $$;

create function pg_temp.getj(p_key text) returns jsonb language sql stable as $$
  select v from jv where k = p_key
$$;

create function pg_temp.reasons(p_key text) returns text language sql stable as $$
  select coalesce(string_agg(e ->> 'reason', ',' order by e ->> 'reason'), '')
    from jsonb_array_elements(pg_temp.getj(p_key) -> 'skipped') e
$$;

-- Runs a statement returning one uuid and stores it under a key.
create function pg_temp.putq(p_key text, p_sql text) returns void language plpgsql as $$
declare r uuid;
begin
  execute pg_temp.sub(p_sql) into r;
  perform pg_temp.put(p_key, r);
end $$;

create function pg_temp.back() returns void language plpgsql as $$
begin reset role; end $$;

-- Acts as a person (by fixture key), through the same path the API uses.
create function pg_temp.as_(p_key text) returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', pg_temp.f('a_' || p_key))::text, true);
  set local role authenticated;
end $$;

create function pg_temp.as_anon() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', '{}', true);
  set local role anon;
end $$;

create function pg_temp.today() returns date language sql stable as $$
  select (now() at time zone 'America/Los_Angeles')::date
$$;

-- Local wall clock time today in the test school's zone.
create function pg_temp.lt(h integer, m integer default 0) returns timestamptz language sql stable as $$
  select (pg_temp.today() + make_time(h, m, 0)) at time zone 'America/Los_Angeles'
$$;



create function pg_temp.mkp(p_key text, p_school uuid, p_role text, p_grade integer default 10,
  p_status text default 'active', p_name text default null) returns void language plpgsql as $$
declare v_auth uuid := gen_random_uuid(); v_id uuid; v_admin boolean;
begin
  -- After the access-core migration a teacher is an admin staff member (is_admin exists).
  v_admin := p_role = 'teacher' and exists (select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'people' and column_name = 'is_admin');
  insert into auth.users (id, aud, role, email)
  values (v_auth, 'authenticated', 'authenticated', p_key || '@pilot-test.invalid');
  insert into public.people (school_id, auth_user_id, email, full_name, role, status, grade)
  values (p_school, v_auth, p_key || '@pilot-test.invalid',
          coalesce(p_name, 'Pilot ' || initcap(p_role) || ' ' || upper(p_key)),
          case when v_admin then 'staff' else p_role end, p_status,
          case when p_role = 'student' then p_grade end)
  returning id into v_id;
  if v_admin then execute format('update public.people set is_admin = true where id = %L', v_id); end if;
  perform pg_temp.put(p_key, v_id);
  perform pg_temp.put('a_' || p_key, v_auth);
end $$;


-- ===================================================================== kiosk helpers

create temp table tv (k text primary key, v text);
grant all on tv to public;

-- Text field of a stored json result.
create function pg_temp.jf(p_key text, p_field text) returns text language sql stable as $$
  select v ->> p_field from jv where k = p_key
$$;

-- Pairs a device to a room through the real teacher and service calls; stores its id and token.
create function pg_temp.mkdev(p_key text, p_room text) returns void language plpgsql as $$
declare j jsonb; j2 jsonb;
begin
  perform pg_temp.as_('t1');
  j := public.create_kiosk_pairing(pg_temp.f(p_room), p_key);
  reset role;
  j2 := public.pair_kiosk(j ->> 'code');
  insert into tv values ('tok_' || p_key, j2 ->> 'token');
  perform pg_temp.put(p_key, (j2 ->> 'device_id')::uuid);
end $$;

create function pg_temp.tok(p_key text) returns text language sql stable as $$
  select v from tv where k = 'tok_' || p_key
$$;

-- The device's six digit code, off windows ago (0 is now).
create function pg_temp.dcode(p_key text, p_off integer default 0) returns text language sql stable as $$
  select public._code_for(d.secret, floor(extract(epoch from now()) / 30)::bigint - p_off)
    from public.kiosk_devices d where d.id = pg_temp.f(p_key)
$$;

create function pg_temp.tkt(p_key text, p_code text, p_ip text default null, p_cookie text default null)
returns void language plpgsql as $$
begin
  reset role;
  -- Each call site gets its own address unless it names one, so the shared no-address bucket stays untouched.
  insert into jv values (p_key, public.scan_ticket(p_code,
    coalesce(p_ip, '198.18.' || (abs(hashtext(p_key)) % 250) || '.' || (abs(hashtext(p_key) / 256) % 250))::inet,
    'test-ua', p_cookie))
  on conflict (k) do update set v = excluded.v;
end $$;

create function pg_temp.scn(p_key text, p_who text, p_tkey text, p_cookie text default null, p_force boolean default false)
returns void language plpgsql as $$
begin
  reset role;
  insert into jv values (p_key, public.scan(pg_temp.f('a_' || p_who), (pg_temp.getj(p_tkey) ->> 'ticket_id')::uuid,
                                           coalesce(p_cookie, 'ck_' || p_who), p_force))
  on conflict (k) do update set v = excluded.v;
end $$;

-- One full phone scan: ticket from a code, then redeem.
create function pg_temp.go(p_key text, p_who text, p_code text, p_ip text default null) returns void language plpgsql as $$
begin
  perform pg_temp.tkt(p_key || '_t', p_code, p_ip);
  perform pg_temp.scn(p_key, p_who, p_key || '_t');
end $$;

create function pg_temp.pass(p_person text, p_off integer default 0) returns text language sql stable security definer set search_path = public, extensions, pg_temp as $$
  select 'g1.' || pg_temp.f(p_person) || '.' || w || '.'
         || encode(substr(extensions.hmac(pg_temp.f(p_person)::text || '.' || w, ps.seed, 'sha256'), 1, 8), 'hex')
    from public.pass_seeds ps, (select floor(extract(epoch from now()) / 30)::bigint + p_off as w) x
   where ps.person_id = pg_temp.f(p_person)
$$;

create function pg_temp.mksh2(p_key text, p_event text, p_room text, p_start timestamptz, p_end timestamptz)
returns void language plpgsql as $$
declare v_id uuid;
begin
  insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity, room_id)
  values (pg_temp.f(p_event), pg_temp.f('T'), p_start, p_end, 30, case when p_room is not null then pg_temp.f(p_room) end)
  returning id into v_id;
  perform pg_temp.put(p_key, v_id);
end $$;

create function pg_temp.su2(p_shift text, p_person text) returns void language plpgsql as $$
declare v_id uuid;
begin
  insert into public.signups (shift_id, person_id, slot) values (pg_temp.f(p_shift), pg_temp.f(p_person), 'confirmed')
  returning id into v_id;
  perform pg_temp.put('g_' || p_shift || '_' || p_person, v_id);
end $$;

-- ===================================================================== fixtures

do $$
declare
  tz constant text := 'America/Los_Angeles'; v_today date := (now() at time zone tz)::date;
  v_t uuid; v_o uuid; v_id uuid; k text;
begin
  insert into public.schools (slug, name, timezone) values ('kiosk-t-' || substr(md5(random()::text), 1, 10), 'Kiosk Test', tz)
  returning id into v_t;
  insert into public.schools (slug, name, timezone) values ('kiosk-o-' || substr(md5(random()::text), 1, 10), 'Kiosk Other', tz)
  returning id into v_o;
  perform pg_temp.put('T', v_t); perform pg_temp.put('O', v_o);
  insert into public.terms (school_id, name, starts_on, ends_on) values (v_t, 'Spring', v_today - 7, v_today + 120) returning id into v_id;
  perform pg_temp.put('term', v_id);
  insert into public.terms (school_id, name, starts_on, ends_on) values (v_o, 'Other', v_today - 7, v_today + 120);

  perform pg_temp.mkp('t1', v_t, 'teacher');
  perform pg_temp.mkp('st1', v_t, 'staff');
  perform pg_temp.mkp('off1', v_t, 'student');
  update public.people set is_officer = true where id = pg_temp.f('off1');
  insert into public.access_grants (school_id, person_id, capability, scope_kind, granted_by)
  values (v_t, pg_temp.f('off1'), 'door', 'all', pg_temp.f('t1'));
  perform pg_temp.mkp('o1', v_o, 'student');
  for k in select 's' || g from generate_series(1, 19) g loop
    perform pg_temp.mkp(k, v_t, 'student');
  end loop;

  insert into public.rooms (school_id, name, aliases) values (v_t, 'Room 204', array['Rm 204']) returning id into v_id;
  perform pg_temp.put('R1', v_id);
  insert into public.rooms (school_id, name) values (v_t, 'Gym') returning id into v_id;
  perform pg_temp.put('R2', v_id);
  insert into public.rooms (school_id, name) values (v_t, 'Library') returning id into v_id;
  perform pg_temp.put('R3', v_id);

  insert into public.events (school_id, title, credit_rule, fixed_hours, drop_in, created_by)
  values (v_t, 'Kiosk Actual', 'actual', 2, false, pg_temp.f('t1')) returning id into v_id;
  perform pg_temp.put('evA', v_id);
  insert into public.events (school_id, title, credit_rule, fixed_hours, drop_in, created_by)
  values (v_t, 'Kiosk Drop In', 'actual', 2, true, pg_temp.f('t1')) returning id into v_id;
  perform pg_temp.put('evD', v_id);
  insert into public.events (school_id, title, location, credit_rule, fixed_hours, drop_in, created_by)
  values (v_t, 'Kiosk Alias', 'rm 204', 'actual', 2, false, pg_temp.f('t1')) returning id into v_id;
  perform pg_temp.put('evL', v_id);

  perform pg_temp.mksh2('live', 'evA', 'R1', now() - interval '1 hour', now() + interval '2 hours');
  perform pg_temp.mksh2('gymA', 'evA', 'R2', now() - interval '2 hours', now() + interval '5 minutes');
  perform pg_temp.mksh2('gymB', 'evA', 'R2', now() + interval '5 minutes', now() + interval '2 hours');
  perform pg_temp.mksh2('drop', 'evD', 'R3', now() - interval '1 hour', now() + interval '2 hours');
  perform pg_temp.mksh2('alias', 'evL', null, now() + interval '3 days', now() + interval '3 days 2 hours');
  perform pg_temp.mksh2('old', 'evA', 'R1', now() - interval '5 hours', now() - interval '3 hours');
  perform pg_temp.mksh2('recent', 'evA', 'R1', now() - interval '3 hours', now() - interval '1 minute');
  perform pg_temp.mksh2('old2', 'evA', 'R1', now() - interval '9 hours', now() - interval '7 hours');
  perform pg_temp.mksh2('later', 'evA', 'R3', now() + interval '5 minutes', now() + interval '2 hours');
  perform pg_temp.mksh2('noroom', 'evA', null, now() - interval '1 hour', now() + interval '2 hours');
  perform pg_temp.su2('noroom', 's18'); perform pg_temp.su2('noroom', 's19');

  foreach k in array array['s1','s2','s3','s5','s7','s8','s9','s10','s11','s14'] loop
    perform pg_temp.su2('live', k);
  end loop;
  perform pg_temp.su2('gymA', 's6'); perform pg_temp.su2('gymB', 's6');
  foreach k in array array['s12','s13','s14'] loop perform pg_temp.su2('old', k); end loop;
  perform pg_temp.su2('recent', 's15');
  perform pg_temp.su2('old2', 's14');
  perform pg_temp.su2('gymA', 's16'); perform pg_temp.su2('later', 's16');
  perform pg_temp.mksh2('oA', 'evA', 'R2', now() - interval '1 hour', now() - interval '8 minutes');
  perform pg_temp.mksh2('oB', 'evA', 'R3', now() - interval '8 minutes', now() + interval '1 hour');
  perform pg_temp.su2('oA', 's17'); perform pg_temp.su2('oB', 's17');
end $$;

-- ===================================================================== rooms

select pg_temp.eq('a shift finds its room through the location alias', $q$select public._room_of_shift({alias})::text = {R1}::text$q$, 'true');

-- ===================================================================== pairing and the screen

select pg_temp.as_('s1');
select pg_temp.errs('a student cannot make a pairing', $q$select public.create_kiosk_pairing({R1}, 'x')$q$, 'not_a_teacher');
select pg_temp.back();
select pg_temp.mkdev('dev1', 'R1');
select pg_temp.mkdev('dev2', 'R2');
select pg_temp.mkdev('dev3', 'R3');
select pg_temp.eq('three devices are paired', $q$select count(*)::text from public.kiosk_devices where school_id = {T}$q$, '3');
select pg_temp.runj('poll1', format($q$select public.kiosk_poll(%L, null)$q$, pg_temp.tok('dev1')));
select pg_temp.eq('poll: ok status', $q$select pg_temp.jf('poll1', 'status')$q$, 'ok');
select pg_temp.eq('poll: shows the live shift', $q$select pg_temp.getj('poll1') -> 'shift' ->> 'title'$q$, 'Kiosk Actual');
select pg_temp.eq('poll: the code is the device code of this window', $q$select (pg_temp.jf('poll1', 'code') = pg_temp.dcode('dev1'))::text$q$, 'true');
select pg_temp.eq('poll: names the room', $q$select pg_temp.getj('poll1') -> 'room' ->> 'name'$q$, 'Room 204');
select pg_temp.eq('poll: an unknown token', format($q$select public.kiosk_poll(%L, null) ->> 'status'$q$, 'nope'), 'unknown');
select pg_temp.eq('poll: an idle room has no code', format($q$select (public.kiosk_poll(%L, null) -> 'code') is null$q$, pg_temp.tok('dev1')), 'false');
select pg_temp.eq('pairing code is single use', $q$select public.pair_kiosk('000000') ->> 'error'$q$, 'bad_code');

-- ===================================================================== the toggle

select pg_temp.go('a1', 's1', pg_temp.dcode('dev1'));
select pg_temp.eq('scan: first scan checks in', $q$select pg_temp.jf('a1', 'status')$q$, 'in');
select pg_temp.eq('scan: method is device_code', $q$select method from public.sessions where person_id = {s1} and shift_id = {live}$q$, 'device_code');
select pg_temp.eq('scan: the result names the person as First L.', $q$select pg_temp.getj('a1') -> 'person' ->> 'display_name'$q$, 'Pilot S.');
select pg_temp.go('a2', 's1', pg_temp.dcode('dev1'));
select pg_temp.eq('scan: a double scan is just_in', $q$select pg_temp.jf('a2', 'status')$q$, 'just_in');
select pg_temp.eq('scan: still one open session', $q$select count(*)::text from public.sessions where person_id = {s1} and checked_out_at is null$q$, '1');
select pg_temp.scn('a2f', 's1', 'a2_t', null, true);
select pg_temp.eq('scan: Leaving now on a replay checks out', $q$select pg_temp.jf('a2f', 'status')$q$, 'out');
select pg_temp.scn('a2g', 's1', 'a2_t', null, true);
select pg_temp.eq('scan: Leaving now twice does not check back in', $q$select pg_temp.jf('a2g', 'status')$q$, 'out');
update public.sessions set checked_out_at = null where person_id = pg_temp.f('s1') and shift_id = pg_temp.f('live');
update public.sessions set checked_in_at = now() - interval '20 minutes' where person_id = pg_temp.f('s1') and shift_id = pg_temp.f('live');
select pg_temp.go('a3', 's1', pg_temp.dcode('dev1'));
select pg_temp.eq('scan: after the dwell the scan checks out', $q$select pg_temp.jf('a3', 'status')$q$, 'out');
select pg_temp.eq('scan: out reports the minutes', $q$select pg_temp.jf('a3', 'minutes')$q$, '20');
select pg_temp.eq('scan: out credits nothing until review', $q$select count(*)::text from public.hours_entries where person_id = {s1}$q$, '0');
select pg_temp.go('a4', 's1', pg_temp.dcode('dev1'));
select pg_temp.eq('scan: a closed session says already_out', $q$select pg_temp.jf('a4', 'status')$q$, 'already_out');
select pg_temp.runj('poll2', format($q$select public.kiosk_poll(%L, now() - interval '1 minute')$q$, pg_temp.tok('dev1')));
select pg_temp.eq('poll: events carry the out', $q$select pg_temp.getj('poll2') -> 'events' -> 0 ->> 'kind'$q$, 'out');
select pg_temp.eq('poll: events never carry a full name', $q$select (pg_temp.getj('poll2') -> 'events' -> 0 ->> 'display_name')$q$, 'Pilot S.');
select pg_temp.eq('poll: a null cursor returns no events', format($q$select jsonb_array_length(public.kiosk_poll(%L, null) -> 'events')::text$q$, pg_temp.tok('dev1')), '0');

-- the code window
select pg_temp.go('w1', 's2', pg_temp.dcode('dev1', 1));
select pg_temp.eq('code: the previous window still works', $q$select pg_temp.jf('w1', 'status')$q$, 'in');
select pg_temp.tkt('w2', pg_temp.dcode('dev1', 2));
select pg_temp.eq('code: two windows old is bad_code', $q$select pg_temp.jf('w2', 'error')$q$, 'bad_code');

-- tickets
select pg_temp.go('u1', 's3', pg_temp.dcode('dev1'));
select pg_temp.scn('u2', 's5', 'u1_t');
select pg_temp.eq('ticket: someone else cannot redeem it', $q$select pg_temp.jf('u2', 'error')$q$, 'ticket_used');
select pg_temp.scn('u3', 's3', 'u1_t');
select pg_temp.eq('ticket: a replay returns the stored result', $q$select pg_temp.jf('u3', 'replay')$q$, 'true');
select pg_temp.tkt('late1', pg_temp.dcode('dev1'));
update public.scan_tickets set scanned_at = now() - interval '6 minutes' where id = (pg_temp.getj('late1') ->> 'ticket_id')::uuid;
select pg_temp.scn('late2', 's5', 'late1');
select pg_temp.eq('ticket: a ticket redeemed late checks in', $q$select pg_temp.jf('late2', 'status')$q$, 'in');
select pg_temp.eq('ticket: at the scan time', $q$select (checked_in_at = now() - interval '6 minutes')::text from public.sessions where person_id = {s5}$q$, 'true');
select pg_temp.eq('ticket: late_ticket is flagged', $q$select ('late_ticket' = any (attention_reasons))::text from public.sessions where person_id = {s5}$q$, 'true');
select pg_temp.tkt('exp1', pg_temp.dcode('dev1'));
update public.scan_tickets set expires_at = now() - interval '1 minute' where id = (pg_temp.getj('exp1') ->> 'ticket_id')::uuid;
select pg_temp.scn('exp2', 's7', 'exp1');
select pg_temp.eq('ticket: an expired ticket is ticket_expired', $q$select pg_temp.jf('exp2', 'error')$q$, 'ticket_expired');
do $$ begin for i in 1..9 loop perform pg_temp.scn('exp3', 's7', 'exp1'); end loop; end $$;
select pg_temp.scn('exp4', 's7', 'exp1');
select pg_temp.eq('ticket: ten failed redemptions in ten minutes rate limit the person', $q$select pg_temp.jf('exp4', 'error')$q$, 'rate_limited');
select pg_temp.go('o1s', 'o1', pg_temp.dcode('dev1'));
select pg_temp.eq('ticket: another school cannot use it', $q$select pg_temp.jf('o1s', 'error')$q$, 'not_allowed');

-- wrong room, chaining, back to back shifts
select pg_temp.go('wr', 's6', pg_temp.dcode('dev1'));
select pg_temp.eq('wrong room: names the room', $q$select pg_temp.jf('wr', 'error')$q$, 'wrong_room');
select pg_temp.eq('wrong room: says where the shift is', $q$select pg_temp.getj('wr') -> 'your_shift' ->> 'room'$q$, 'Gym');
insert into public.sessions (signup_id, shift_id, person_id, checked_in_at, method, device_id)
values (pg_temp.f('g_gymA_s6'), pg_temp.f('gymA'), pg_temp.f('s6'), now() - interval '20 minutes', 'device_code', 'ck_s6');
select pg_temp.go('ch', 's6', pg_temp.dcode('dev2'));
select pg_temp.eq('chain: out of A and into B in one scan', $q$select pg_temp.jf('ch', 'status')$q$, 'chained');
select pg_temp.eq('chain: A is closed at the scan', $q$select (checked_out_at = now())::text from public.sessions where signup_id = {g_gymA_s6}$q$, 'true');
select pg_temp.eq('chain: B opens at the same instant', $q$select (checked_in_at = now() and checked_out_at is null)::text from public.sessions where signup_id = {g_gymB_s6}$q$, 'true');
select pg_temp.eq('chain: B is flagged chained', $q$select ('chained' = any (attention_reasons))::text from public.sessions where signup_id = {g_gymB_s6}$q$, 'true');
select pg_temp.runj('poll3', format($q$select public.kiosk_poll(%L, now() - interval '1 minute')$q$, pg_temp.tok('dev2')));
select pg_temp.eq('chain: the room sees one chained event, not an out and an in', $q$select jsonb_array_length(pg_temp.getj('poll3') -> 'events')::text || '/' || (pg_temp.getj('poll3') -> 'events' -> 0 ->> 'kind')$q$, '1/chained');

-- open in one room, scanning in another closes the first session at the scan
insert into public.sessions (signup_id, shift_id, person_id, checked_in_at, method, device_id)
values (pg_temp.f('g_gymA_s16'), pg_temp.f('gymA'), pg_temp.f('s16'), now() - interval '20 minutes', 'device_code', 'ck_s16');
select pg_temp.go('xr', 's16', pg_temp.dcode('dev3'));
select pg_temp.eq('other room: the scan checks in here', $q$select pg_temp.jf('xr', 'status')$q$, 'in');
select pg_temp.eq('other room: the session in the first room is closed at the scan', $q$select (checked_out_at = now())::text from public.sessions where signup_id = {g_gymA_s16}$q$, 'true');
select pg_temp.eq('other room: only one session is open', $q$select count(*)::text from public.sessions where person_id = {s16} and checked_out_at is null$q$, '1');
select pg_temp.eq('chain: the later shift is on screen', $q$select pg_temp.getj('poll3') -> 'shift' ->> 'id' = {gymB}::text$q$, 'true');

-- ===================================================================== revoke and PIN

select pg_temp.as_('t1');
select public.revoke_kiosk(pg_temp.f('dev2'));
select pg_temp.back();
select pg_temp.eq('revoked: poll says revoked', format($q$select public.kiosk_poll(%L, null) ->> 'status'$q$, pg_temp.tok('dev2')), 'revoked');
select pg_temp.tkt('rv', pg_temp.dcode('dev2'));
select pg_temp.eq('revoked: its code stops resolving', $q$select pg_temp.jf('rv', 'error')$q$, 'bad_code');
select pg_temp.as_('t1');
select public.restore_kiosk(pg_temp.f('dev2'));
select pg_temp.back();
select pg_temp.eq('restore: undo brings it back', format($q$select public.kiosk_poll(%L, null) ->> 'status'$q$, pg_temp.tok('dev2')), 'ok');

select pg_temp.eq('pin: none set yet', format($q$select public.kiosk_unlock(%L, '1234') ->> 'error'$q$, pg_temp.tok('dev1')), 'no_pin');
select pg_temp.as_('t1');
select pg_temp.errs('pin: must be digits', $q$select public.set_kiosk_pin('12ab')$q$, 'bad_pin');
select public.set_kiosk_pin('4821');
select pg_temp.t('pin: the teacher sees it is set', $q$select public.kiosk_pin_is_set()$q$);
select pg_temp.errs('pin: change needs the old PIN', $q$select public.change_kiosk_pin('0000', '1357')$q$, 'wrong_pin');
select pg_temp.errs('pin: change checks the new PIN shape', $q$select public.change_kiosk_pin('4821', '12ab')$q$, 'bad_pin');
select pg_temp.t('pin: change with the old PIN works', $q$select public.change_kiosk_pin('4821', '1357')$q$);
select pg_temp.errs('pin: the old PIN stops working', $q$select public.change_kiosk_pin('4821', '4821')$q$, 'wrong_pin');
select pg_temp.t('pin: reset needs no old PIN', $q$select public.set_kiosk_pin('4821')$q$);
select pg_temp.errl('pin: the hash is not readable', $q$select pin_hash from public.kiosk_secrets$q$, 'permission denied%');
select pg_temp.errl('devices: the secret is not readable', $q$select secret from public.kiosk_devices$q$, 'permission denied%');
select pg_temp.t('devices: a teacher lists them', $q$select count(*) = 3 from public.kiosk_devices$q$);
select pg_temp.back();
select pg_temp.eq('pin: wrong', format($q$select public.kiosk_unlock(%L, '0000') ->> 'error'$q$, pg_temp.tok('dev1')), 'bad_pin');
select pg_temp.eq('pin: three more', format($q$select (public.kiosk_unlock(%L, '0000') ->> 'tries_left') || (public.kiosk_unlock(%L, '0000') ->> 'tries_left') || (public.kiosk_unlock(%L, '0000') ->> 'tries_left')$q$, pg_temp.tok('dev1'), pg_temp.tok('dev1'), pg_temp.tok('dev1')), '321');
select pg_temp.eq('pin: the fifth wrong PIN locks the device', format($q$select public.kiosk_unlock(%L, '0000') ->> 'error'$q$, pg_temp.tok('dev1')), 'locked');
select pg_temp.eq('pin: the right PIN is refused while locked', format($q$select public.kiosk_unlock(%L, '4821') ->> 'error'$q$, pg_temp.tok('dev1')), 'locked');
select pg_temp.eq('pin: the lock is per device', format($q$select (public.kiosk_unlock(%L, '4821') ->> 'ok')$q$, pg_temp.tok('dev3')), 'true');
update public.kiosk_devices set pin_locked_until = now() - interval '1 second' where id = pg_temp.f('dev1');
select pg_temp.runj('un1', format($q$select public.kiosk_unlock(%L, '4821')$q$, pg_temp.tok('dev1')));
select pg_temp.eq('pin: the right PIN opens the menu after the lock', $q$select pg_temp.jf('un1', 'ok')$q$, 'true');
insert into tv values ('nonce1', pg_temp.jf('un1', 'nonce'));
select pg_temp.eq('pin: typed names need the nonce', format($q$select public.kiosk_type_name(%L, 'bad', 'Pilot') ->> 'error'$q$, pg_temp.tok('dev1')), 'unlock_required');
select pg_temp.eq('pin: three letters minimum', format($q$select jsonb_array_length(public.kiosk_type_name(%L, %L, 'Pi') -> 'results')::text$q$, pg_temp.tok('dev1'), (select v from tv where k = 'nonce1')), '0');
select pg_temp.runj('tn', format($q$select public.kiosk_type_name(%L, %L, 'Pilot Student')$q$, pg_temp.tok('dev1'), (select v from tv where k = 'nonce1')));
select pg_temp.eq('pin: at most five rows from the signed-up roster', $q$select jsonb_array_length(pg_temp.getj('tn') -> 'results')::text$q$, '5');
select pg_temp.eq('pin: rows carry no full name', $q$select (pg_temp.getj('tn') -> 'results' -> 0 ->> 'display_name') like 'Pilot S%.'$q$, 'true');
select pg_temp.eq('pin: a student not on the shift is not offered', format($q$select jsonb_array_length(public.kiosk_type_name(%L, %L, 'Pilot Student S4') -> 'results')::text$q$, pg_temp.tok('dev1'), (select v from tv where k = 'nonce1')), '0');
select pg_temp.runj('tc', format($q$select public.kiosk_check_in_name(%L, %L, %L)$q$, pg_temp.tok('dev1'), (select v from tv where k = 'nonce1'), pg_temp.f('s8')));
select pg_temp.eq('typed name: checks in', $q$select pg_temp.jf('tc', 'status')$q$, 'in');
select pg_temp.eq('typed name: method kiosk and flagged typed_name', $q$select method || '/' || ('typed_name' = any (attention_reasons))::text from public.sessions where person_id = {s8}$q$, 'kiosk/true');
select pg_temp.eq('typed name: someone not signed up is refused', format($q$select public.kiosk_check_in_name(%L, %L, %L) ->> 'error'$q$, pg_temp.tok('dev1'), (select v from tv where k = 'nonce1'), pg_temp.f('s4')), 'not_signed_up');
select pg_temp.eq('menu: switch room', format($q$select public.kiosk_set_room(%L, %L, %L) ->> 'ok'$q$, pg_temp.tok('dev1'), (select v from tv where k = 'nonce1'), pg_temp.f('R3')), 'true');
select pg_temp.eq('menu: the device now polls the new room', format($q$select public.kiosk_poll(%L, null) -> 'room' ->> 'name'$q$, pg_temp.tok('dev1')), 'Library');
select pg_temp.eq('menu: unpair', format($q$select public.kiosk_unpair(%L, %L) ->> 'ok'$q$, pg_temp.tok('dev1'), (select v from tv where k = 'nonce1')), 'true');
select pg_temp.eq('menu: unpaired means revoked', format($q$select public.kiosk_poll(%L, null) ->> 'status'$q$, pg_temp.tok('dev1')), 'revoked');

-- drop-in room and staff
select pg_temp.go('d1', 'st1', pg_temp.dcode('dev3'));
select pg_temp.eq('staff: scans in to a drop-in room', $q$select pg_temp.jf('d1', 'status')$q$, 'in');
select pg_temp.eq('staff: sees no term hours', $q$select (pg_temp.getj('d1') -> 'term_hours') = 'null'::jsonb or (pg_temp.getj('d1') -> 'term_hours') is null$q$, 'true');
select pg_temp.go('d2', 's4', pg_temp.dcode('dev3'));
select pg_temp.eq('drop in: a student not signed up checks in', $q$select pg_temp.jf('d2', 'status')$q$, 'in');
select pg_temp.eq('drop in: the signup was created', $q$select count(*)::text from public.signups where person_id = {s4} and shift_id = {drop}$q$, '1');
select pg_temp.go('d3', 's10', pg_temp.dcode('dev3'));
select pg_temp.eq('drop in: a signed-up student in another room is not mixed in, they overlap', $q$select pg_temp.jf('d3', 'error')$q$, 'overlap');

-- ===================================================================== rate limits, posters

select pg_temp.back();
do $$ declare i integer; begin for i in 1..20 loop perform pg_temp.tkt('rl' || i, '999999', '10.9.9.9'); end loop; end $$;
select pg_temp.tkt('rl21', '999999', '10.9.9.9');
select pg_temp.eq('limit: the 21st failed ticket from one ip', $q$select pg_temp.jf('rl21', 'error')$q$, 'rate_limited');
select pg_temp.tkt('rl22', pg_temp.dcode('dev2'), '10.9.9.9');
select pg_temp.eq('limit: even a good code is refused for that ip', $q$select pg_temp.jf('rl22', 'error')$q$, 'rate_limited');
update public.schools set network_cidrs = array['10.8.0.0/16']::cidr[] where id = pg_temp.f('T');
do $$ declare i integer; begin for i in 1..30 loop perform pg_temp.tkt('nl' || i, '999999', '10.8.0.5'); end loop; end $$;
select pg_temp.eq('limit: school network ips get 120', $q$select pg_temp.jf('nl30', 'error')$q$, 'bad_code');
do $$ declare i integer; begin for i in 1..20 loop perform pg_temp.tkt('ck' || i, '999999', null, 'cookie-x'); end loop; end $$;
select pg_temp.tkt('ck21', '999999', null, 'cookie-x');
select pg_temp.eq('limit: 20 attempts per phone cookie', $q$select pg_temp.jf('ck21', 'error')$q$, 'rate_limited');

select pg_temp.as_('t1');
select pg_temp.runj('pst', $q$select to_jsonb(public.room_poster({R1}))$q$);
select pg_temp.back();
select pg_temp.eq('poster: five characters, no 0 O 1 I L', $q$select (pg_temp.getj('pst') #>> '{}') ~ '^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}$'$q$, 'true');
select pg_temp.eq('poster: stable within the term', $q$select (pg_temp.getj('pst') #>> '{}' = (select code from public.room_posters where room_id = {R1}))::text$q$, 'true');
select pg_temp.go('p1', 's9', (pg_temp.getj('pst') #>> '{}'), '10.8.0.7');
select pg_temp.eq('poster: checks in on the network', $q$select pg_temp.jf('p1', 'status')$q$, 'in');
select pg_temp.eq('poster: flagged poster_code only', $q$select array_to_string(attention_reasons, ',') from public.sessions where person_id = {s9}$q$, 'poster_code');
select pg_temp.go('p2', 's11', (pg_temp.getj('pst') #>> '{}'), '203.0.113.9');
select pg_temp.eq('poster: off the network adds off_network', $q$select array_to_string(array(select unnest(attention_reasons) order by 1), ',') from public.sessions where person_id = {s11}$q$, 'off_network,poster_code');
update public.schools set network_cidrs = '{}' where id = pg_temp.f('T');
select pg_temp.go('p3', 's2', (pg_temp.getj('pst') #>> '{}'), '203.0.113.9');
select pg_temp.eq('poster: with no network list the signal is skipped', $q$select pg_temp.jf('p3', 'status')$q$, 'just_in');
-- a kiosk_code ticket on a shift with no room is held to the school network list too
create function pg_temp.kcode(p_key text) returns text language sql stable as $$
  select public._code_for(ss.kiosk_secret, floor(extract(epoch from now()) / 30)::bigint)
    from public.shift_secrets ss where ss.shift_id = pg_temp.f(p_key)
$$;
select pg_temp.eq('kiosk code: the shift has no room', $q$select (public._room_of_shift({noroom}) is null)::text$q$, 'true');
update public.schools set network_cidrs = array['10.8.0.0/16']::cidr[] where id = pg_temp.f('T');
select pg_temp.go('k1', 's18', pg_temp.kcode('noroom'), '10.8.0.9');
select pg_temp.eq('kiosk code: no room, on the network is clean', $q$select pg_temp.jf('k1', 'status') || ':' || (select array_to_string(attention_reasons, ',') from public.sessions where person_id = {s18})$q$, 'in:');
select pg_temp.go('k2', 's19', pg_temp.kcode('noroom'), '203.0.113.9');
select pg_temp.eq('kiosk code: no room, off the network adds off_network', $q$select array_to_string(array(select unnest(attention_reasons) order by 1), ',') from public.sessions where person_id = {s19}$q$, 'off_network');
update public.schools set network_cidrs = '{}' where id = pg_temp.f('T');

update public.terms set ends_on = (now() at time zone 'America/Los_Angeles')::date - 1 where id = pg_temp.f('term');
insert into public.terms (school_id, name, starts_on, ends_on)
values (pg_temp.f('T'), 'Summer', (now() at time zone 'America/Los_Angeles')::date, (now() at time zone 'America/Los_Angeles')::date + 60);
select pg_temp.as_('t1');
select pg_temp.eq('poster: a new term gets a new code', $q$select (public.room_poster({R1}) <> (select v #>> '{}' from jv where k = 'pst'))::text$q$, 'true');
select pg_temp.back();
select pg_temp.tkt('p4', (pg_temp.getj('pst') #>> '{}'));
select pg_temp.eq('poster: the last term poster is dead', $q$select pg_temp.jf('p4', 'error')$q$, 'bad_code');

-- a missing address is a shared bucket, never an exemption
do $$ begin for i in 1..20 loop perform public.scan_ticket('000000', null, 'ua', null); end loop; end $$;
select pg_temp.eq('null ip: scan_ticket still rate limits', $q$select public.scan_ticket('000000', null, 'ua', null) ->> 'error'$q$, 'rate_limited');
do $$ begin for i in 1..10 loop perform public.pair_kiosk('000000', null); end loop; end $$;
select pg_temp.eq('null ip: pair_kiosk still rate limits', $q$select public.pair_kiosk('000000', null) ->> 'error'$q$, 'rate_limited');

-- ===================================================================== permissions

select pg_temp.as_('s1');
select pg_temp.errl('scan is not callable by a signed-in user', $q$select public.scan(gen_random_uuid(), gen_random_uuid())$q$, 'permission denied%');
select pg_temp.errl('scan_ticket is not callable by a signed-in user', $q$select public.scan_ticket('123456')$q$, 'permission denied%');
select pg_temp.errl('kiosk_poll is not callable by a signed-in user', $q$select public.kiosk_poll('x')$q$, 'permission denied%');
select pg_temp.eq('rooms are invisible to a student', $q$select count(*)::text from public.rooms$q$, '0');
select pg_temp.eq('a student cannot change the school network list', $q$with u as (update public.schools set network_cidrs = array['10.1.0.0/16']::cidr[] where id = {T} returning 1) select count(*)::text from u$q$, '0');
select pg_temp.back();
select pg_temp.as_('t1');
select pg_temp.eq('a teacher sets the school network list', $q$with u as (update public.schools set network_cidrs = array['10.1.0.0/16']::cidr[] where id = {T} returning 1) select count(*)::text from u$q$, '1');
select pg_temp.eq('the network list kept the value', $q$select network_cidrs::text from public.schools where id = {T}$q$, '{10.1.0.0/16}');
select pg_temp.eq('a teacher cannot change another school network list', $q$with u as (update public.schools set network_cidrs = array['10.1.0.0/16']::cidr[] where id = {O} returning 1) select count(*)::text from u$q$, '0');
select pg_temp.putq('pshift', $q$insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity, room_id) values ({evA}, {T}, now() + interval '40 days', now() + interval '40 days 2 hours', 5, {R2}) returning id$q$);
select pg_temp.eq('a teacher creates a shift in a room', $q$select (room_id = {R2})::text from public.shifts where id = {pshift}$q$, 'true');
select pg_temp.eq('a teacher moves a shift to another room', $q$with u as (update public.shifts set room_id = {R3} where id = {pshift} returning room_id) select (room_id = {R3})::text from u$q$, 'true');
select pg_temp.back();
insert into public.rooms (school_id, name) values (pg_temp.f('O'), 'Far Room');
select pg_temp.putq('farroom', $q$select id from public.rooms where school_id = {O} and name = 'Far Room'$q$);
select pg_temp.as_('t1');
select pg_temp.errl('a shift cannot point at another school room', $q$update public.shifts set room_id = {farroom} where id = {pshift}$q$, '%foreign key%');
select pg_temp.back();
select pg_temp.as_('s1');
select pg_temp.eq('a student cannot move a shift to another room', $q$with u as (update public.shifts set room_id = {R1} where id = {pshift} returning 1) select count(*)::text from u$q$, '0');
select pg_temp.errl('a student cannot create a shift', $q$insert into public.shifts (event_id, school_id, starts_at, ends_at, capacity, room_id) values ({evA}, {T}, now() + interval '41 days', now() + interval '41 days 2 hours', 5, {R2})$q$, '%row-level security%');
select pg_temp.back();
delete from public.shifts where id = pg_temp.f('pshift');
update public.schools set network_cidrs = '{}' where id = pg_temp.f('T');
select pg_temp.as_anon();
select pg_temp.errl('anon cannot scan', $q$select public.scan(gen_random_uuid(), gen_random_uuid())$q$, 'permission denied%');
select pg_temp.back();

-- ===================================================================== the pass and the door

select pg_temp.as_('s2');
select pg_temp.t('pass: a seed of 32 hex characters, stable', $q$select public.my_pass_seed() ~ '^[0-9a-f]{32}$' and public.my_pass_seed() = public.my_pass_seed()$q$);
select pg_temp.as_('s13');
select public.my_pass_seed();
select pg_temp.as_('s12');
select public.my_pass_seed();
select pg_temp.as_('s14');
select public.my_pass_seed();
select pg_temp.back();
update public.people set status = 'active' where id = pg_temp.f('s12');
select pg_temp.as_('s5');
select pg_temp.errs('door: a plain student cannot scan', $q$select public.door_scan({live}, 'x')$q$, 'not_an_officer');
select pg_temp.as_('t1');
select pg_temp.runj('dsx', format($q$select public.door_scan(%L, %L, null, gen_random_uuid())$q$, pg_temp.f('live'), 'g1.' || gen_random_uuid() || '.1.0000000000000000'));
select pg_temp.eq('door: a junk pass is bad_pass', $q$select pg_temp.jf('dsx', 'error')$q$, 'bad_pass');
select pg_temp.back();
-- s10 has a seed made by the owner's own call
select pg_temp.as_('s10');
select public.my_pass_seed();
select pg_temp.back();
insert into public.pass_seeds (person_id) values (pg_temp.f('s14')) on conflict do nothing;
select pg_temp.as_('off1');
select pg_temp.runj('dp1', format($q$select public.door_scan(%L, %L, now(), '11111111-1111-4111-8111-111111111111')$q$, pg_temp.f('live'), pg_temp.pass('s10')));
select pg_temp.eq('door: an officer scans a pass in', $q$select pg_temp.jf('dp1', 'status') || '/' || pg_temp.jf('dp1', 'ok')$q$, 'in/true');
select pg_temp.back();
select pg_temp.eq('door: method pass', $q$select method from public.sessions where person_id = {s10}$q$, 'pass');
select pg_temp.as_('off1');
select pg_temp.runj('dp2', format($q$select public.door_scan(%L, %L, now(), '11111111-1111-4111-8111-111111111111')$q$, pg_temp.f('live'), pg_temp.pass('s10')));
select pg_temp.back();
select pg_temp.eq('door: a replayed item id changes nothing', $q$select (select count(*) from public.sessions where person_id = {s10})::text || '/' || pg_temp.jf('dp2', 'status')$q$, '1/in');
select pg_temp.as_('off1');
select pg_temp.runj('dp3', format($q$select public.door_scan(%L, %L, now())$q$, pg_temp.f('live'), pg_temp.pass('s10', 2)));
select pg_temp.eq('door: two windows of skew is accepted', $q$select pg_temp.jf('dp3', 'status')$q$, 'just_in');
select pg_temp.runj('dp4', format($q$select public.door_scan(%L, %L, now())$q$, pg_temp.f('live'), pg_temp.pass('s10', 3)));
select pg_temp.eq('door: three windows is pass_expired', $q$select pg_temp.jf('dp4', 'error')$q$, 'pass_expired');
select pg_temp.runj('dp5', format($q$select public.door_scan(%L, %L, now())$q$, pg_temp.f('live'), replace(pg_temp.pass('s10'), '.', ',')));
select pg_temp.eq('door: a mangled token is bad_pass', $q$select pg_temp.jf('dp5', 'error')$q$, 'bad_pass');
select pg_temp.runj('dsy', format($q$select public.door_sync(jsonb_build_array(
    jsonb_build_object('id', gen_random_uuid(), 'shift_id', %L, 'token', %L, 'scanned_at', now() - interval '10 minutes'),
    jsonb_build_object('id', gen_random_uuid(), 'shift_id', %L, 'token', 'junk', 'scanned_at', now())))$q$,
    pg_temp.f('live'), pg_temp.pass('s14', -20), pg_temp.f('live')));
select pg_temp.eq('door_sync: one final result per item', $q$select jsonb_array_length(pg_temp.getj('dsy'))::text || '/' || (pg_temp.getj('dsy') -> 0 ->> 'status') || '/' || (pg_temp.getj('dsy') -> 1 ->> 'error')$q$, '2/in/bad_pass');
select pg_temp.back();
select pg_temp.eq('door_sync: an old scan is flagged offline_door', $q$select ('offline_door' = any (attention_reasons))::text from public.sessions where person_id = {s14} and shift_id = {live}$q$, 'true');
-- an offline door scan that syncs after a newer scan into another room never closes that newer session
insert into public.pass_seeds (person_id) values (pg_temp.f('s17')) on conflict do nothing;
insert into public.sessions (signup_id, shift_id, person_id, checked_in_at, method, device_id)
values (pg_temp.f('g_oB_s17'), pg_temp.f('oB'), pg_temp.f('s17'), now() - interval '5 minutes', 'device_code', 'ck_s17');
select pg_temp.as_('off1');
select pg_temp.runj('ooo', format($q$select public.door_sync(jsonb_build_array(
    jsonb_build_object('id', gen_random_uuid(), 'shift_id', %L, 'token', %L, 'scanned_at', now() - interval '10 minutes')))$q$,
    pg_temp.f('oA'), pg_temp.pass('s17', -20)));
select pg_temp.back();
select pg_temp.eq('out of order: the old door scan lands', $q$select pg_temp.getj('ooo') -> 0 ->> 'status'$q$, 'in');
select pg_temp.eq('out of order: the newer session stays open', $q$select (checked_out_at is null)::text from public.sessions where signup_id = {g_oB_s17}$q$, 'true');
select pg_temp.eq('out of order: the old session ends when the newer one began, flagged', $q$select (checked_in_at = now() - interval '10 minutes' and checked_out_at = now() - interval '5 minutes' and 'out_of_order' = any (attention_reasons) and needs_attention)::text from public.sessions where signup_id = {g_oA_s17}$q$, 'true');
select pg_temp.eq('out of order: nothing auto-closed, one session open', $q$select (select count(*) from public.sessions where person_id = {s17} and auto_closed)::text || '/' || (select count(*) from public.sessions where person_id = {s17} and checked_out_at is null)::text$q$, '0/1');
select pg_temp.as_('st1');
select pg_temp.errs('door: staff without a door grant are refused', $q$select public.door_scan({live}, 'junk')$q$, 'not_an_officer');
select pg_temp.back();
select pg_temp.as_('s3');
select pg_temp.errs('door: a student with no grant is refused', $q$select public.door_scan({live}, 'junk')$q$, 'not_an_officer');
select pg_temp.back();
insert into public.access_grants (school_id, person_id, capability, scope_kind, scope_id, granted_by)
values (pg_temp.f('T'), pg_temp.f('s3'), 'door', 'event', pg_temp.f('evD'), pg_temp.f('t1'));
select pg_temp.as_('s3');
select pg_temp.errs('door: a door grant for another event does not open this shift', $q$select public.door_scan({live}, 'junk')$q$, 'not_an_officer');
select pg_temp.back();
insert into public.access_grants (school_id, person_id, capability, scope_kind, granted_by)
values (pg_temp.f('T'), pg_temp.f('st1'), 'door', 'all', pg_temp.f('t1'));
select pg_temp.as_('st1');
select pg_temp.eq('door: staff run the door', $q$select (public.door_scan({live}, 'junk') ->> 'error')$q$, 'bad_pass');
select pg_temp.back();

-- ===================================================================== a forgotten checkout is never paid

-- close_stale_sessions is global and staging is shared, so count what other schools already have open past their
-- end and grace and expect only this test's own two on top.
insert into jv values ('stale_before', to_jsonb((select count(*) from public.sessions se join public.shifts s on s.id = se.shift_id
  join public.schools sc on sc.id = s.school_id where se.checked_out_at is null and s.ends_at + make_interval(mins => sc.checkin_opens_minutes) < now())));

insert into public.sessions (signup_id, shift_id, person_id, checked_in_at, method)
select pg_temp.f('g_old_' || k), pg_temp.f('old'), pg_temp.f(k), s.starts_at + interval '10 minutes', 'device_code'
  from unnest(array['s12', 's13']) k, public.shifts s where s.id = pg_temp.f('old');
insert into public.sessions (signup_id, shift_id, person_id, checked_in_at, method)
select pg_temp.f('g_recent_s15'), pg_temp.f('recent'), pg_temp.f('s15'), s.starts_at + interval '10 minutes', 'device_code'
  from public.shifts s where s.id = pg_temp.f('recent');
select pg_temp.eq('stale: only sessions past the end and the grace close', $q$select (public.close_stale_sessions() - (select (v #>> '{}')::int from jv where k = 'stale_before'))::text$q$, '2');
select pg_temp.eq('stale: closed at the check-in, not the end', $q$select (checked_out_at = checked_in_at and auto_closed)::text from public.sessions where person_id = {s12} and shift_id = {old}$q$, 'true');
select pg_temp.eq('stale: a session inside the grace stays open', $q$select (checked_out_at is null)::text from public.sessions where shift_id = {recent}$q$, 'true');
select pg_temp.as_('t1');
select public.review_signup(pg_temp.f('g_old_s12'), true);
select pg_temp.eq('stale: review credits nothing for a 10 minute stay', $q$select count(*)::text from public.hours_entries where signup_id = {g_old_s12} and voided_at is null$q$, '0');
select pg_temp.back();
select pg_temp.as_('s13');
select pg_temp.errs('leave time: not before the check-in', $q$select public.answer_leave_time((select id from public.sessions where person_id = {s13}), (select starts_at from public.shifts where id = {old}))$q$, 'bad_leave_time');
select pg_temp.errs('leave time: not after the end', $q$select public.answer_leave_time((select id from public.sessions where person_id = {s13}), now())$q$, 'bad_leave_time');
select public.answer_leave_time((select id from public.sessions where person_id = pg_temp.f('s13')), (select starts_at + interval '70 minutes' from public.shifts where id = pg_temp.f('old')));
select pg_temp.as_('s5');
select pg_temp.errs('leave time: not another person session', $q$select public.answer_leave_time((select id from public.sessions where person_id = {s13}), (select starts_at + interval '70 minutes' from public.shifts where id = {old}))$q$, 'session_not_found');
select pg_temp.errs('leave time: a student cannot accept', $q$select public.accept_leave_time((select id from public.sessions where person_id = {s13}))$q$, 'not_a_teacher');
select pg_temp.back();
insert into public.checkout_proposals (school_id, session_id, signup_id, person_id, leave_at, reply)
select pg_temp.f('T'), se.id, se.signup_id, se.person_id, se.checked_in_at + interval '60 minutes', 'left at 11'
  from public.sessions se where se.person_id = pg_temp.f('s13');
select pg_temp.as_('t1');
select pg_temp.eq('leave time: one key accepts and credits the claimed hour', $q$select public.accept_leave_time((select id from public.sessions where person_id = {s13}))::text$q$, '1.00');
select pg_temp.back();
select pg_temp.eq('leave time: the ledger holds one hour', $q$select sum(hours)::text from public.hours_entries where signup_id = {g_old_s13} and voided_at is null$q$, '1.00');
select pg_temp.eq('leave time: the session is closed at the claim', $q$select (checked_out_at = (select starts_at + interval '70 minutes' from public.shifts where id = {old}) and not auto_closed)::text from public.sessions where person_id = {s13}$q$, 'true');
select pg_temp.eq('leave time: accepting dismisses the pending checkout proposal', $q$select string_agg(status, ',') from public.checkout_proposals where person_id = {s13}$q$, 'dismissed');
-- a proposal never rewrites a session that was closed for real in the meantime
select pg_temp.back();
insert into public.checkout_proposals (school_id, session_id, signup_id, person_id, leave_at, reply)
select pg_temp.f('T'), se.id, se.signup_id, se.person_id, se.checked_in_at + interval '45 minutes', 'left at 10:45'
  from public.sessions se where se.person_id = pg_temp.f('s12');
update public.sessions set auto_closed = false, checked_out_at = checked_in_at + interval '30 minutes' where person_id = pg_temp.f('s12');
select pg_temp.as_('t1');
select public.decide_checkout_proposal((select id from public.checkout_proposals where person_id = pg_temp.f('s12') and status = 'pending'), true);
select pg_temp.back();
select pg_temp.eq('proposal: applying leaves a really closed session alone', $q$select (checked_out_at = checked_in_at + interval '30 minutes')::text from public.sessions where person_id = {s12}$q$, 'true');
update public.sessions set auto_closed = true, checked_out_at = checked_in_at where person_id = pg_temp.f('s12');
insert into public.checkout_proposals (school_id, session_id, signup_id, person_id, leave_at, reply)
select pg_temp.f('T'), se.id, se.signup_id, se.person_id, se.checked_in_at + interval '45 minutes', 'left at 10:45'
  from public.sessions se where se.person_id = pg_temp.f('s12');
select pg_temp.as_('t1');
select public.decide_checkout_proposal((select id from public.checkout_proposals where person_id = pg_temp.f('s12') and status = 'pending'), true);
select pg_temp.back();
select pg_temp.eq('proposal: applying closes an auto-closed session at the leave time', $q$select (checked_out_at = checked_in_at + interval '45 minutes' and not auto_closed)::text from public.sessions where person_id = {s12}$q$, 'true');

-- the one-time backfill
insert into public.sessions (signup_id, shift_id, person_id, checked_in_at, checked_out_at, method, auto_closed)
select pg_temp.f('g_old2_s14'), pg_temp.f('old2'), pg_temp.f('s14'), s.starts_at + interval '5 minutes', s.ends_at, 'kiosk_code', true
  from public.shifts s where s.id = pg_temp.f('old2');
\i supabase/migrations/20261227100100_kiosk_backfill.sql
select pg_temp.eq('backfill: an unreviewed auto-close is zeroed', $q$select (checked_out_at = checked_in_at)::text from public.sessions where signup_id = {g_old2_s14}$q$, 'true');

-- ===================================================================== summary

\o
\set QUIET off
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from res;
select n, name from res where not ok order by n;
do $$
declare v_fail integer;
begin
  select count(*) into v_fail from res where not ok;
  if v_fail > 0 then raise exception 'kiosk: % assertion(s) failed', v_fail; end if;
end $$;
rollback;
