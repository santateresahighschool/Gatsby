-- Assignment texts (migration 20270121130200, onb3 ask D). Builds its own school and always rolls back. Phone numbers are 555 numbers; nothing is sent.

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
declare v_t uuid; v_e uuid; d timestamptz := date_trunc('hour', now()) + interval '4 days';
begin
  insert into public.schools (slug, name, timezone)
  values ('atext-' || substr(md5(random()::text), 1, 10), 'Assign Text Test', 'America/Los_Angeles') returning id into v_t;
  perform pg_temp.put('T', v_t);
  perform pg_temp.mkp('t1', v_t, 'staff');
  update public.people set is_admin = true, full_name = 'Pat Pham' where id = pg_temp.f('t1');
  perform pg_temp.mkp('s1', v_t, 'student');
  perform pg_temp.mkp('s2', v_t, 'student');
  perform pg_temp.mkp('s3', v_t, 'student');
  perform pg_temp.mkp('s4', v_t, 'student');
  insert into public.person_sms (person_id, phone, sms_opt_in_at, phone_confirmed_at) values
    (pg_temp.f('s1'), '+14085550101', now(), now()),
    (pg_temp.f('s2'), '+14085550102', now(), now()),
    (pg_temp.f('s3'), '+14085550103', now(), now());
  update public.person_sms set sms_opt_out_at = now() where person_id = pg_temp.f('s3');
  insert into public.events (school_id, title, credit_rule, fixed_hours, drop_in, created_by, location)
  values (v_t, 'Toy drive. See www.x.com/a', 'fixed', 2, false, pg_temp.f('t1'), 'Gym') returning id into v_e;
  perform pg_temp.put('E', v_e);
  perform pg_temp.mksh('far', v_e, v_t, d, 2, 5, 'Sorter', 'students', 'unpaid');
  perform pg_temp.mksh('soon', v_e, v_t, now() + interval '50 minutes', 2, 5, 'Soon', 'students', 'unpaid');
  perform pg_temp.mksh('now', v_e, v_t, now() + interval '1 minute', 2, 5, 'Now', 'students', 'unpaid');
  insert into public.events (school_id, title, credit_rule, fixed_hours, drop_in, created_by, location)
  values (v_t, 'Canned goods', 'fixed', 2, false, pg_temp.f('t1'), 'Gym') returning id into v_e;
  perform pg_temp.mksh('rem_a', v_e, v_t, now() + interval '20 minutes', 2, 5, 'RemA', 'students', 'unpaid');
  perform pg_temp.mksh('rem_b', v_e, v_t, now() + interval '21 minutes', 2, 5, 'RemB', 'students', 'unpaid');
end $$;

-- ===================================================================== being asked queues one text

select pg_temp.as_('t1');
select pg_temp.eq('asked: four people', $q$select jsonb_array_length(public.assign_to_shift({far}, array[{s1}, {s2}, {s3}, {s4}]) -> 'added')::text$q$, '4');
select pg_temp.back();
select pg_temp.eq('text: only the opted-in people are queued',
  $q$select count(*)::text from public.outbound_messages where shift_id = {far} and kind = 'assigned'$q$, '2');
select pg_temp.eq('text: says who, what and when, with no link left in it',
  $q$select body from public.outbound_messages where shift_id = {far} and kind = 'assigned' and person_id = {s1}$q$,
  pg_temp.val($q$select 'Gatsby: Pat Pham asked you to take Toy drive  See www x com-a, ' || to_char((select starts_at from public.shifts where id = {far}) at time zone 'America/Los_Angeles', 'Dy Mon FMDD FMHH12:MI AM') || '. Reply Yes, No or Maybe.'$q$));
select pg_temp.eq('text: one segment', $q$select (max(length(body)) <= 160)::text from public.outbound_messages where shift_id = {far}$q$, 'true');

-- ===================================================================== a texted answer

select pg_temp.put('m_s1', pg_temp.val($q$select id::text from public.outbound_messages where shift_id = {far} and kind = 'assigned' and person_id = {s1}$q$)::uuid);
select pg_temp.eq('reply: a number that is not theirs is ignored',
  $q$select public.assignment_text_answer({m_s1}, '+14085559999', 'yes') ->> 'ok'$q$, 'false');
select pg_temp.eq('reply: Yes signs them up and says so',
  $q$select public.assignment_text_answer({m_s1}, '1 (408) 555-0101', 'yes') ->> 'reply'$q$,
  pg_temp.val($q$select 'Gatsby: you are in for Toy drive  See www x com-a, ' || to_char((select starts_at from public.shifts where id = {far}) at time zone 'America/Los_Angeles', 'Dy Mon FMDD FMHH12:MI AM') || '.'$q$));
select pg_temp.eq('reply: the signup is real', $q$select slot from public.signups where shift_id = {far} and person_id = {s1} and state = 'active'$q$, 'confirmed');
select pg_temp.eq('reply: remembered as a text answer', $q$select answered_via || '/' || answer from public.shift_assignments where shift_id = {far} and person_id = {s1}$q$, 'text/yes');
select pg_temp.put('m_s2', pg_temp.val($q$select id::text from public.outbound_messages where shift_id = {far} and kind = 'assigned' and person_id = {s2}$q$)::uuid);
select pg_temp.eq('reply: Maybe is kept without a signup',
  $q$select public.assignment_text_answer({m_s2}, '+14085550102', 'maybe') ->> 'answer'$q$, 'maybe');
select pg_temp.eq('reply: No pulls back unsent reminders', $q$select public.assignment_text_answer({m_s2}, '+14085550102', 'no') ->> 'answer'$q$, 'no');

-- ===================================================================== taking someone off pulls the text back

select pg_temp.as_('t1');
select pg_temp.eq('add one more, then unassign', $q$select jsonb_array_length(public.assign_to_shift({now}, array[{s1}]) -> 'added')::text$q$, '1');
select pg_temp.eq('unassign', $q$select public.unassign_from_shift(array(select id from public.shift_assignments where shift_id = {now}))::text$q$, '1');
select pg_temp.back();
select pg_temp.eq('the unsent text was cancelled', $q$select status from public.outbound_messages where shift_id = {now} and kind = 'assigned'$q$, 'canceled');

-- ===================================================================== reminders

select pg_temp.as_('t1');
select pg_temp.eq('soon: asked', $q$select jsonb_array_length(public.assign_to_shift({soon}, array[{s1}, {s2}]) -> 'added')::text$q$, '2');
select pg_temp.back();
update public.shift_assignments set created_at = now() - interval '3 hours', answer = 'yes' where shift_id = pg_temp.f('soon') and person_id = pg_temp.f('s1');
update public.shift_assignments set created_at = now() - interval '3 hours' where shift_id = pg_temp.f('soon') and person_id = pg_temp.f('s2');
select pg_temp.eq('1h: both get a reminder', $q$select public.enqueue_assignment_reminders()::text$q$, '2');
select pg_temp.eq('1h: running again adds nothing', $q$select public.enqueue_assignment_reminders()::text$q$, '0');
select pg_temp.eq('1h: a Yes is told, a waiting person is asked again',
  $q$select string_agg(case when body like '%in one hour%' then 'told' when body like '%Reply Yes, No or Maybe%' then 'asked' else '?' end, ',' order by person_id = {s1} desc) from public.outbound_messages where shift_id = {soon} and kind = 'assign_remind'$q$, 'told,asked');

select pg_temp.as_('t1');
select pg_temp.eq('now: asked', $q$select jsonb_array_length(public.assign_to_shift({now}, array[{s1}, {s2}]) -> 'added')::text$q$, '2');
select pg_temp.back();
update public.shift_assignments set created_at = now() - interval '3 hours', answer = 'yes' where shift_id = pg_temp.f('now') and person_id = pg_temp.f('s1');
update public.shift_assignments set created_at = now() - interval '3 hours' where shift_id = pg_temp.f('now') and person_id = pg_temp.f('s2');
select pg_temp.eq('start: only the Yes is texted (the other is still waiting)', $q$select public.enqueue_assignment_reminders()::text$q$, '1');
select pg_temp.eq('start: the text says so', $q$select body like '%is starting now%' from public.outbound_messages where shift_id = {now} and kind = 'assign_start'$q$, 'true');

-- The usual 30 minute reminder skips anyone who is on the shift through an assignment.
select pg_temp.as_('t1');
select pg_temp.eq('30: added to both', $q$select (public.teacher_add_signup({rem_a}, {s2})).slot || (public.teacher_add_signup({rem_b}, {s1})).slot$q$, 'confirmedconfirmed');
select pg_temp.eq('30: assigned to one', $q$select jsonb_array_length(public.assign_to_shift({rem_b}, array[{s1}]) -> 'added')::text$q$, '1');
select pg_temp.back();
update public.signups set created_at = now() - interval '3 hours' where person_id in (pg_temp.f('s1'), pg_temp.f('s2')) and shift_id in (pg_temp.f('rem_a'), pg_temp.f('rem_b'));
update public.shift_assignments set created_at = now() - interval '3 hours' where shift_id = pg_temp.f('rem_b');
select pg_temp.eq('30: only the unassigned shift gets the usual reminder', $q$select public.enqueue_reminders()::text$q$, '1');

-- ===================================================================== summary

\o
\set QUIET off
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed, count(*) as total from res;
select n, name from res where not ok order by n;
do $$
declare v_fail integer;
begin
  select count(*) into v_fail from res where not ok;
  if v_fail > 0 then raise exception 'assignment_texts: % assertion(s) failed', v_fail; end if;
end $$;
rollback;
